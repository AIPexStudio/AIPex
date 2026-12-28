<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — 기존 브라우저 안에서 실행되는 AI 에이전트" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>이미 쓰고 있는 브라우저를 그대로 자동화하세요 — 오픈 소스, DOM 우선, 프라이버시 중심.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-설치-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Chrome Web Store에서 설치" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-설치-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons에서 설치" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="npm aipex-mcp-bridge 버전" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <strong>한국어</strong> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#빠른-시작">빠른 시작</a> · <a href="#데모">데모</a> · <a href="#벤치마크">벤치마크</a> · <a href="#mcp-연동">MCP</a> · <a href="#cli-및-agent-skill">CLI &amp; Skill</a> · <a href="#도구-프로필-2245">도구 프로필</a> · <a href="#비교">비교</a>
</p>

---

## 왜 AIPex인가

대부분의 브라우저 자동화 도구는 별도 브라우저 설치, 월간 구독 또는 브라우징 데이터 제공을 요구합니다. AIPex는 평소 사용하는 **Chrome** 및 **Edge** 내부에서 실행되며 기존 로그인, 쿠키, 탭, 확장 프로그램을 그대로 유지합니다.

| 핵심 장점 | 제공 가치 |
| :--- | :--- |
| **전환 비용 제로** | 별도 브라우저(Dia/Comet)나 월간 구독(ChatGPT Atlas)이 필요 없습니다. 기존 탭과 세션을 그대로 유지합니다. |
| **DOM 우선 고속 처리** | 구조화된 페이지 스냅샷을 `glob`/`grep`으로 검색하고 안정적인 요소 UID로 조작해 토큰과 지연 시간을 줄입니다. |
| **프라이버시 우선 (BYOK)** | BYOK 모드에서는 프롬프트와 스냅샷이 브라우저에서 직접 설정한 LLM 엔드포인트(OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq 또는 로컬 Ollama/vLLM)로 전송되며, 기록은 IndexedDB에 로컬 저장됩니다. 선택형 호스티드 프록시(`claudechrome.com`)도 제공합니다. |
| **단일 런타임** | 사이드 패널, MCP 서버(`aipex-mcp-bridge`), 터미널 CLI(`browser-cli`), Agent Skill(`aipex-browser`)이 동일한 로컬 런타임을 공유합니다. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="AIPex 아키텍처 — 직접 사이드 패널 및 공유 로컬 MCP/CLI 데몬" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## 빠른 시작

1. **설치** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) 또는 [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa)
2. **열기** — 툴바의 AIPex 아이콘 클릭
3. **자동화** — 원하는 작업을 자연어로 입력하거나 음성으로 지시

<details open>
<summary><strong>직접 API 키 사용 (예: DeepSeek)</strong></summary>

1. **Settings → AI Configuration**을 열고 **BYOK**를 켭니다.
2. **DeepSeek**를 선택하고 **Enable**을 켠 뒤 [API 키](https://platform.deepseek.com/api_keys)를 입력합니다. **Presets**에서 `deepseek-flash` 또는 `deepseek-v4-pro`를 선택하거나 도구 호출을 지원하는 [모델 ID](https://api-docs.deepseek.com/)를 입력합니다.
3. **Test Connection** → **Save Settings**를 클릭하고 채팅에서 저장된 BYOK 모델을 선택합니다.
4. 아무 기사를 열고 *"현재 페이지를 세 가지 핵심으로 요약해 줘."*라고 입력해 보세요.

</details>

---

## 데모

### "탭이 100개나 열려 있어요. 살려주세요."

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>"브라우저를 떠나지 않고 이 주제 조사해 줘"</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>"트윗 하나 작성해 줘"</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>"이 시험 통과할 수 있게 도와줘"</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## 벤치마크

**AIPex MCP vs `@playwright/mcp`**: **55개 페어 태스크**([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) 및 S1/S2 콜드 스타트·웜 DOM 마이크로 벤치마크. 동일한 DeepSeek 모델(`deepseek-chat` 텍스트 전용 에이전트, 익명화된 `deepseek-v4-pro` 블라인드 심사) 사용.

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp 벤치마크 — 완료율, 속도, 효율성" width="100%" />
</p>

| 스위트 | AIPex MCP | `@playwright/mcp` | 차이 |
| :--- | :---: | :---: | :--- |
| **전체 (55 태스크)** | **90.9% (50/55)** · 중앙 **4.43s** · 도구 **0.58s** | 85.5% (47/55) · 중앙 5.43s · 도구 1.75s | **+5.5 pp · 중앙 1.23× 빠름 · 도구 3.02× 빠름** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · 중앙 **3.25s** · 도구 **0.47s** | 90.0% (27/30) · 중앙 3.97s · 도구 1.63s | **+3.3 pp · 중앙 1.22× 빠름 · 도구 3.50× 빠름** |
| **WebVoyager 실제 웹 (15)** | **80.0% (12/15)** · 중앙 15.69s · 도구 **4.34s** | 66.7% (10/15) · 중앙 **15.09s** · 도구 6.38s | **+13.3 pp · 도구 1.47× 빠름** |
| **Capabilities (10)** | **100.0% (10/10)** · 도구 **0.47s** · **3.5 KB** | 100.0% (10/10) · 도구 1.27s · 9.3 KB | **100% 동점 · 도구 2.68× 빠름 · 63% 경량** |
| **S1 콜드 스타트 (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× 빠름 · 346× 경량** |
| **S2 웜 5k DOM 탐색 (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× 빠름 · 363× 경량** |

> [!NOTE]
> 스크립트, 고정 데이터셋, 방법론 및 원시 트레이스: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> 멀티 엔진 CI(Firefox/WebKit), `page.route` 모킹, HAR/trace 수집 및 병렬 헤드리스 CI는 Playwright의 강점이며 본 벤치마크 범위 밖입니다.

---

## MCP 연동

[Model Context Protocol (MCP)](https://modelcontextprotocol.io)를 통해 Cursor, Claude Code, Claude Desktop, Windsurf, VS Code Copilot이 실제 브라우저를 직접 제어할 수 있습니다.

### 1단계: MCP 서버 등록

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

### 2단계: 확장 프로그램 연결

1. MCP 클라이언트를 실행한 뒤 AIPex **Settings → Connection → MCP WebSocket Bridge**를 엽니다.
2. WebSocket URL을 `ws://localhost:9223/extension`으로 설정합니다.
3. **Connect**를 클릭합니다.

> [!TIP]
> [MCP 브리지](mcp-bridge/README.md#raw-cli)는 기본적으로 **25개 도구**를 노출합니다. 브리지 환경 변수 `AIPEX_TOOL_PROFILE`을 `15` 또는 `18`로 설정하고 클라이언트를 재시작해 더 간결한 카탈로그를 사용할 수 있습니다(`15`는 `read_page` 지원 확장 필요).

---

## CLI 및 Agent Skill

### 터미널 CLI (`browser-cli`)

`browser-cli`는 `aipex-mcp-bridge`와 함께 제공되며 MCP와 같은 로컬 데몬을 공유합니다.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

명령 그룹: `tab`, `page`, `interact`, `download`, `intervention`, `skill`. 원시 도구 호출용 `aipex-cli`도 함께 제공됩니다.

### Agent Skill (`aipex-browser`)

[Claude Code](https://claude.ai/code) 및 [OpenClaw](https://openclaw.dev) 호환 런타임을 위한 **`aipex-browser`** 스킬 패키지가 기본 25개 MCP 도구, 파라미터 스키마 및 자동화 패턴을 제공합니다.

자세한 내용은 [`skill/SKILL.md`](skill/SKILL.md)를 참고하세요.

---

## 도구 프로필 (2.2.45)

채팅 입력창 옆의 **Select automation mode** 메뉴(눈 또는 달 아이콘)에서 **Tool set**을 선택할 수 있습니다. [2.2.45 소스 빌드](DEVELOPMENT.md) 기준이며 이전 스토어 버전은 메뉴가 다를 수 있습니다.

| 채팅 도구 세트 | 적합한 상황 |
| :--- | :--- |
| **Lean · 15** *(기본값)* | 페이지 읽기, 이동, 폼 입력. 본문은 `read_page`, 컨트롤과 ID는 `search_elements`로 찾습니다. |
| **Compact · 18** | 탭 전환, 본문, 메타데이터, 에디터 값 도구를 분리해 사용하고 싶을 때. |
| **Full · 25** | 스킬, 다운로드, 하이라이트를 자주 사용하는 워크플로. |

Lean과 Compact는 필요 시 도구를 추가합니다. Background Mode는 스크린샷을 숨기므로 Lean은 14개 도구로 시작합니다. 반복 탐색이 감지되면 다른 동작을 제안하고 지연 도구를 일시적으로 숨깁니다.

[55개 태스크 프로필 비교](benchmarks/README.md#comparing-aipex-tool-profiles)에서 업데이트된 15개 도구 에이전트는 **44/55 → 49/55**로 향상됐고, 연속 동일 호출은 **55 → 11**로 줄었습니다(25개 대조군은 **45/55**). Playwright 비교와는 별도의 실행입니다.

---

## 비교

| 기능 | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **브라우저 전환** | 불필요 | 필요 | 필요 | 불필요 |
| **가격** | 무료 (MIT) | 유료 | 유료 | 유료 |
| **오픈 소스** | 예 | 아니오 | 아니오 | 아니오 |
| **프라이버시 / BYOK** | 완전 (BYOK + 로컬) | 부분 | 부분 | 부분 |
| **MCP & CLI** | 내장 | 미지원 | 미지원 | 미지원 |

---

## 로드맵

- **페이지 이해**
  - [x] 접근성 트리
  - [x] 최적화된 DOM 스냅샷
  - [ ] 비전 보조 폴백
- **컨텍스트 엔지니어링**
  - [x] 검색 기반 조회 (`glob` / `grep`)
  - [x] 미사용 스냅샷 정리
  - [x] UID 기반 조작
  - [x] 적응형 도구 프로필 & 재시도 가드
- **연동 & 스킬**
  - [x] Cursor, Claude Code & VS Code Copilot (MCP)
  - [x] 터미널 CLI (`browser-cli`)
  - [x] 스킬 & 스크립트 실행
- **평가**
  - [x] MiniWoB++, WebVoyager & Capabilities 벤치마크
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## 기여하기

기여를 환영합니다! 개발 환경 설정, 빌드 및 테스트 방법은 [DEVELOPMENT.md](DEVELOPMENT.md)를 확인하세요.

### 기여자

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="AIPex 기여자" />
</a>

### 스타 히스토리

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## 관련 오픈 소스 디렉터리

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — 자동 CI 상태 검증이 포함된 AI·개발·생산성·프라이버시 Chrome 확장 프로그램 모음.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — 자동 CI 품질 검증이 포함된 자율형 및 브라우저 AI 에이전트 모음.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="웹사이트" /></a>
</p>
