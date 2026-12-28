<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — ИИ-агент внутри вашего текущего браузера" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Автоматизируйте браузер, которым уже пользуетесь — открытый код, DOM прежде всего и приватность.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Установить-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Установить из Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Установить-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Установить из Edge Add-ons" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="Версия npm aipex-mcp-bridge" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="Лицензия: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <strong>Русский</strong>
</p>

<p align="center">
  <a href="#быстрый-старт">Быстрый старт</a> · <a href="#демо">Демо</a> · <a href="#бенчмарки">Бенчмарки</a> · <a href="#интеграция-mcp">MCP</a> · <a href="#cli-и-agent-skill">CLI и Skill</a> · <a href="#профили-инструментов-2245">Профили</a> · <a href="#сравнение">Сравнение</a>
</p>

---

## Почему AIPex

Большинство инструментов автоматизации требуют установить отдельный браузер, оформить платную подписку или передать данные просмотра. AIPex работает прямо в **Chrome** и **Edge**, сохраняя ваши сессии, cookie, вкладки и расширения.

| Преимущество | Что вы получаете |
| :--- | :--- |
| **Ноль миграции** | Не нужен отдельный браузер (Dia/Comet) или подписка (ChatGPT Atlas). Все вкладки и сессии остаются на месте. |
| **Скорость DOM-first** | Поиск по структурированным снимкам (`glob`/`grep`) и действия по стабильным UID элементов до обращения к зрению — меньше токенов и задержек. |
| **Приватность (BYOK)** | В режиме BYOK запросы и снимки страниц отправляются напрямую из браузера на ваш LLM-эндпоинт (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq или локальный Ollama/vLLM), а история хранится в IndexedDB без релей-сервера AIPex. Доступен опциональный прокси (`claudechrome.com`). |
| **Единый runtime** | Боковая панель, MCP-сервер (`aipex-mcp-bridge`), CLI (`browser-cli`) и skill (`aipex-browser`) используют один локальный runtime. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="Архитектура AIPex — Прямая боковая панель и общий локальный демон MCP/CLI" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Быстрый старт

1. **Установите** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) или [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Откройте** — Нажмите на иконку AIPex на панели браузера.
3. **Автоматизируйте** — Напишите или продиктуйте задачу обычным языком.

<details open>
<summary><strong>Свой API-ключ (пример: DeepSeek)</strong></summary>

1. Откройте **Settings → AI Configuration** и включите **BYOK**.
2. Выберите **DeepSeek**, включите **Enable** и введите [API-ключ](https://platform.deepseek.com/api_keys). Выберите `deepseek-flash` или `deepseek-v4-pro` в **Presets** либо укажите другой [ID модели](https://api-docs.deepseek.com/) с поддержкой tool calling.
3. Нажмите **Test Connection**, затем **Save Settings**. Выберите сохранённую модель BYOK в чате.
4. Откройте статью и попробуйте: *«Кратко перескажи текущую страницу в трёх пунктах.»*

</details>

---

## Демо

### «У меня открыто 100 вкладок. Помоги.»

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>«Изучи эту тему, не выходя из браузера»</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>«Напиши твит за меня»</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>«Помоги сдать этот экзамен»</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Бенчмарки

**AIPex MCP vs `@playwright/mcp`** на **55 парных задачах** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) плюс микробенчмарки S1/S2 холодного старта и горячего DOM с идентичными моделями DeepSeek (`deepseek-chat` текстовый агент и слепой судья `deepseek-v4-pro`).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="Бенчмарк AIPex MCP vs @playwright/mcp — Выполнение, скорость и эффективность" width="100%" />
</p>

| Набор | AIPex MCP | `@playwright/mcp` | Разница |
| :--- | :---: | :---: | :--- |
| **Всего (55 задач)** | **90.9% (50/55)** · мед **4.43s** · tool **0.58s** | 85.5% (47/55) · мед 5.43s · tool 1.75s | **+5.5 pp · мед быстрее в 1.23× · tool быстрее в 3.02×** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · мед **3.25s** · tool **0.47s** | 90.0% (27/30) · мед 3.97s · tool 1.63s | **+3.3 pp · мед быстрее в 1.22× · tool быстрее в 3.50×** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · мед 15.69s · tool **4.34s** | 66.7% (10/15) · мед **15.09s** · tool 6.38s | **+13.3 pp · tool быстрее в 1.47×** |
| **Capabilities (10)** | **100.0% (10/10)** · tool **0.47s** · **3.5 KB** | 100.0% (10/10) · tool 1.27s · 9.3 KB | **100% ничья · tool быстрее в 2.68× · меньше на 63%** |
| **S1 Холодный старт (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **быстрее в 1.25× · меньше в 346×** |
| **S2 Горячий 5k DOM (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **быстрее в 2.05× · меньше в 363×** |

> [!NOTE]
> Скрипты, датасеты, методология и сырые логи: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Кросс-браузерный CI (Firefox/WebKit), моки `page.route`, HAR/trace и параллельные headless-фермы остаются сильными сторонами Playwright вне рамок этого теста.

---

## Интеграция MCP

Подключите Cursor, Claude Code, Claude Desktop, Windsurf и VS Code Copilot к вашему реальному браузеру через [Model Context Protocol (MCP)](https://modelcontextprotocol.io).

### Шаг 1: Зарегистрируйте MCP-сервер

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

### Шаг 2: Подключите расширение

1. Запустите MCP-клиент и откройте в AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Укажите WebSocket URL: `ws://localhost:9223/extension`.
3. Нажмите **Connect**.

> [!TIP]
> [MCP-мост](mcp-bridge/README.md#raw-cli) по умолчанию публикует **25 инструментов**. Задайте `AIPEX_TOOL_PROFILE` равным `15` или `18` и перезапустите клиент (`15` требует расширение с поддержкой `read_page`).

---

## CLI и Agent Skill

### Терминальный CLI (`browser-cli`)

`browser-cli` поставляется вместе с `aipex-mcp-bridge` и использует тот же локальный демон, что и MCP.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Группы команд: `tab`, `page`, `interact`, `download`, `intervention` и `skill`. Низкоуровневый `aipex-cli` по-прежнему доступен для прямых вызовов.

### Agent Skill (`aipex-browser`)

AIPex включает готовый пакет навыков **`aipex-browser`** для совместимых агентов (например, [Claude Code](https://claude.ai/code) и [OpenClaw](https://openclaw.dev)) с каталогом из 25 инструментов MCP, схемами параметров и частыми сценариями.

Подробности: [`skill/SKILL.md`](skill/SKILL.md).

---

## Профили инструментов (2.2.45)

Откройте меню **Select automation mode** (иконка глаза или луны) рядом с полем чата и выберите **Tool set**. Доступно в [сборке 2.2.45 из исходников](DEVELOPMENT.md); в старых версиях из магазина меню может отличаться.

| Набор в чате | Когда использовать |
| :--- | :--- |
| **Lean · 15** *(по умолчанию)* | Чтение страниц, навигация и заполнение форм через `read_page` и `search_elements`. |
| **Compact · 18** | Отдельные инструменты для переключения вкладок, контента, метаданных и редакторов. |
| **Full · 25** | Полный каталог для сценариев со скиллами, загрузками и подсветкой. |

Lean и Compact подключают инструменты по мере необходимости. В Background Mode скриншоты скрыты, поэтому Lean стартует с 14 инструментами. При повторных проверках AIPex предлагает другое действие и временно скрывает зациклившийся инструмент.

В [сравнении профилей на 55 задачах](benchmarks/README.md#comparing-aipex-tool-profiles) обновлённый агент с 15 инструментами выполнил **49/55** (было **44/55**), а последовательные повторы снизились с **55 до 11**. Контрольный прогон на 25 инструментов показал **45/55**. Это отдельный запуск от сравнения с Playwright.

---

## Сравнение

| Функция | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Перенос браузера** | Не требуется | Требуется | Требуется | Не требуется |
| **Цена** | Бесплатно (MIT) | Платно | Платно | Платно |
| **Открытый код** | Да | Нет | Нет | Нет |
| **Приватность / BYOK** | Полная (BYOK + локально) | Частичная | Частичная | Частичная |
| **MCP и CLI** | Встроено | Нет | Нет | Нет |

---

## Дорожная карта

- **Понимание страниц**
  - [x] Дерево доступности (Accessibility Tree)
  - [x] Оптимизированный снимок DOM
  - [ ] Резервный режим с визуальным анализом
- **Инженерия контекста**
  - [x] Поиск по снимку (`glob` / `grep`)
  - [x] Очистка неиспользуемых снимков
  - [x] Операции по UID
  - [x] Адаптивные профили и защита от повторов
- **Интеграции и навыки**
  - [x] Cursor, Claude Code и VS Code Copilot (MCP)
  - [x] Терминальный CLI (`browser-cli`)
  - [x] Навыки и выполнение скриптов
- **Оценка качества**
  - [x] Бенчмарк MiniWoB++, WebVoyager и веб-возможностей
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Участие в разработке

Мы рады вкладу сообщества! Инструкции по настройке, сборке и тестам находятся в [DEVELOPMENT.md](DEVELOPMENT.md).

### Участники

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="Участники AIPex" />
</a>

### История звёзд

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Связанные open-source каталоги

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Подборка AI-, dev-, продуктивных и приватных расширений Chrome с CI-проверками.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Подборка автономных и браузерных ИИ-агентов с CI-проверками.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="Сайт" /></a>
</p>
