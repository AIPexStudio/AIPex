<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — El agente de IA dentro de tu navegador actual" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Automatiza el navegador que ya usas: código abierto, DOM primero y privacidad ante todo.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Instalar-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Instalar desde Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Instalar-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Instalar desde Edge Add-ons" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="Estrellas en GitHub" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="Versión npm de aipex-mcp-bridge" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="Licencia: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <strong>Español</strong> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> · <a href="#demos">Demos</a> · <a href="#benchmarks">Benchmarks</a> · <a href="#integración-mcp">MCP</a> · <a href="#cli-y-agent-skill">CLI y Skill</a> · <a href="#perfiles-de-herramientas-2245">Perfiles</a> · <a href="#comparativa">Comparativa</a>
</p>

---

## Por qué AIPex

La mayoría de las herramientas de automatización te obligan a instalar otro navegador, pagar una suscripción mensual o entregar tus datos de navegación. AIPex funciona directamente en **Chrome** y **Edge** con tus sesiones, cookies, pestañas y extensiones actuales.

| Pilar | Qué obtienes |
| :--- | :--- |
| **Cero migración** | Sin navegador nuevo (Dia/Comet) ni suscripción obligatoria (ChatGPT Atlas). Todas tus pestañas, cookies, sesiones y extensiones siguen donde están. |
| **Velocidad DOM primero** | Busca en snapshots estructurados (`glob`/`grep`) y actúa mediante UIDs estables antes de recurrir a visión, reduciendo tokens y latencia. |
| **Privacidad primero (BYOK)** | En modo BYOK, los prompts y snapshots van directamente de tu navegador a tu endpoint LLM (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq u Ollama/vLLM local), con el historial guardado en IndexedDB sin servidor intermedio de AIPex. También ofrece un proxy alojado opcional (`claudechrome.com`). |
| **Un runtime, todas las interfaces** | Panel lateral, servidor MCP (`aipex-mcp-bridge`), CLI (`browser-cli`) y skill (`aipex-browser`) comparten el mismo runtime local. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="Arquitectura de AIPex — Panel lateral directo y daemon local compartido MCP/CLI" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Inicio rápido

1. **Instala** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) o [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Abre** — Haz clic en el icono de AIPex en la barra de herramientas.
3. **Automatiza** — Escribe o dicta lo que necesitas en lenguaje natural.

<details open>
<summary><strong>Usa tu propia clave (ejemplo: DeepSeek)</strong></summary>

1. Abre **Settings → AI Configuration** y activa **BYOK**.
2. Selecciona **DeepSeek**, activa **Enable** e introduce tu [clave API](https://platform.deepseek.com/api_keys). Elige `deepseek-flash` o `deepseek-v4-pro` en **Presets**, u otro [ID de modelo](https://api-docs.deepseek.com/) compatible con tool calling.
3. Pulsa **Test Connection** y luego **Save Settings**. Selecciona el modelo BYOK guardado en el chat.
4. Abre un artículo y prueba: *«Resume la página actual en tres puntos.»*

</details>

---

## Demos

### «Tengo 100 pestañas abiertas. Ayuda.»

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>«Investiga este tema sin salir del navegador»</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>«Escribe un tuit por mí»</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>«Ayúdame a aprobar este examen»</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Benchmarks

**AIPex MCP vs `@playwright/mcp`** en **55 tareas emparejadas** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) más microbenchmarks S1/S2 de arranque en frío y DOM en caliente, con los mismos modelos DeepSeek (`deepseek-chat` solo texto y juez ciego `deepseek-v4-pro`).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="Benchmark AIPex MCP vs @playwright/mcp — Finalización, velocidad y eficiencia" width="100%" />
</p>

| Suite | AIPex MCP | `@playwright/mcp` | Diferencia |
| :--- | :---: | :---: | :--- |
| **Global (55 tareas)** | **90.9% (50/55)** · **4.43s** med · **0.58s** tool | 85.5% (47/55) · 5.43s med · 1.75s tool | **+5.5 pp · 1.23× más rápido med · 3.02× más rápido tool** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** med · **0.47s** tool | 90.0% (27/30) · 3.97s med · 1.63s tool | **+3.3 pp · 1.22× más rápido med · 3.50× más rápido tool** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s med · **4.34s** tool | 66.7% (10/15) · **15.09s** med · 6.38s tool | **+13.3 pp · 1.47× más rápido tool** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** tool · **3.5 KB** | 100.0% (10/10) · 1.27s tool · 9.3 KB | **Empate 100% · 2.68× más rápido tool · 63% más pequeño** |
| **S1 Arranque en frío (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× más rápido · 346× más pequeño** |
| **S2 DOM 5k en caliente (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× más rápido · 363× más pequeño** |

> [!NOTE]
> Scripts, datasets fijados, metodología y trazas: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Las pruebas CI multinavegador (Firefox/WebKit), mocking con `page.route`, capturas HAR/trace y granjas headless paralelas siguen siendo puntos fuertes de Playwright fuera del alcance de este benchmark.

---

## Integración MCP

Conecta agentes como Cursor, Claude Code, Claude Desktop, Windsurf y VS Code Copilot a tu navegador real mediante [Model Context Protocol (MCP)](https://modelcontextprotocol.io).

### Paso 1: Registra el servidor MCP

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

### Paso 2: Conecta la extensión

1. Inicia tu cliente MCP y abre en AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Configura la URL WebSocket en `ws://localhost:9223/extension`.
3. Haz clic en **Connect**.

> [!TIP]
> El [puente MCP](mcp-bridge/README.md#raw-cli) anuncia **25 herramientas** por defecto. Define `AIPEX_TOOL_PROFILE` como `15` o `18` en el entorno del puente y reinicia el cliente para usar un catálogo más compacto (`15` requiere una extensión compatible con `read_page`).

---

## CLI y Agent Skill

### CLI de terminal (`browser-cli`)

`browser-cli` se distribuye con `aipex-mcp-bridge` y comparte el mismo daemon local que MCP, ideal para scripts, CI y agentes.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Grupos de comandos: `tab`, `page`, `interact`, `download`, `intervention` y `skill`. `aipex-cli` sigue disponible para llamadas directas.

### Agent Skill (`aipex-browser`)

AIPex incluye el skill **`aipex-browser`** para agentes compatibles (como [Claude Code](https://claude.ai/code) y runtimes compatibles con [OpenClaw](https://openclaw.dev)), con el catálogo MCP de 25 herramientas, esquemas y patrones habituales.

Consulta [`skill/SKILL.md`](skill/SKILL.md) para ver la definición completa.

---

## Perfiles de herramientas (2.2.45)

Abre el menú **Select automation mode** (icono de ojo o luna) junto al cuadro de chat y elige **Tool set**. Disponible en la [compilación desde código 2.2.45](DEVELOPMENT.md); las versiones anteriores de tienda pueden variar.

| Perfil en chat | Cuándo usarlo |
| :--- | :--- |
| **Lean · 15** *(por defecto)* | Leer páginas, navegar o rellenar formularios con `read_page` y `search_elements`. |
| **Compact · 18** | Mantener herramientas separadas para cambiar pestañas, contenido, metadatos y editores. |
| **Full · 25** | Catálogo completo para flujos con skills, descargas o resaltado frecuente. |

Lean y Compact añaden herramientas bajo demanda. En Background Mode se ocultan capturas, así que Lean inicia con 14. Si el agente repite la misma inspección, AIPex sugiere otra acción y pausa temporalmente la herramienta bloqueada.

En una [comparativa de 55 tareas](benchmarks/README.md#comparing-aipex-tool-profiles), el agente actualizado de 15 herramientas completó **49/55** (antes **44/55**) y redujo las repeticiones consecutivas de **55 a 11**. El control de 25 herramientas logró **45/55**. Esta prueba fue independiente de la comparativa con Playwright.

---

## Comparativa

| Característica | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Migración de navegador** | Ninguna | Requerida | Requerida | Ninguna |
| **Precio** | Gratis (MIT) | De pago | De pago | De pago |
| **Código abierto** | Sí | No | No | No |
| **Privacidad / BYOK** | Total (BYOK + local) | Parcial | Parcial | Parcial |
| **MCP y CLI** | Integrado | No | No | No |

---

## Hoja de ruta

- **Comprensión de páginas**
  - [x] Árbol de accesibilidad
  - [x] Snapshot DOM optimizado
  - [ ] Respaldo asistido por visión
- **Ingeniería de contexto**
  - [x] Recuperación por búsqueda (`glob` / `grep`)
  - [x] Poda de snapshots sin usar
  - [x] Operaciones basadas en UID
  - [x] Perfiles adaptativos y protección contra reintentos
- **Integraciones y Skills**
  - [x] Cursor, Claude Code y VS Code Copilot (MCP)
  - [x] CLI de terminal (`browser-cli`)
  - [x] Skills y ejecución de scripts
- **Evaluación**
  - [x] Benchmark MiniWoB++, WebVoyager y capacidades web
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Contribuir

¡Las contribuciones son bienvenidas! Consulta [DEVELOPMENT.md](DEVELOPMENT.md) para la configuración, compilación y pruebas.

### Colaboradores

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="Colaboradores de AIPex" />
</a>

### Historial de estrellas

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Directorios open-source relacionados

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Selección curada de extensiones Chrome de IA, desarrollo, productividad y privacidad con verificación CI.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Selección curada de agentes autónomos y de navegador con controles CI.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="Sitio web" /></a>
</p>
