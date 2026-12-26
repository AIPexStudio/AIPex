# Development Guide

This guide covers local setup, build and test commands, and platform-specific notes for contributing to AIPex.

## Prerequisites

- **Node.js 24 LTS** (CI currently pins Node 24; see `.github/workflows/ci.yml`).
- **pnpm 10.x** (`>= 10.26.0`, required for `allowBuilds` in `pnpm-workspace.yaml`).
- **Google Chrome** or **Chromium** (for loading the unpacked extension and running Puppeteer integration tests).

## Repository Layout

- `packages/core` (`@aipexstudio/aipex-core`): platform-agnostic core agent and shared interfaces.
- `packages/dom-snapshot` (`@aipexstudio/dom-snapshot`): DOM snapshot and accessibility tree helpers.
- `packages/browser-runtime` (`@aipexstudio/browser-runtime`): Chrome runtime, automation, and browser tools.
- `packages/aipex-react` (`@aipexstudio/aipex-react`): React UI library (depends on core only).
- `packages/browser-ext` (`@aipexstudio/cool-aipex`): Chrome MV3 extension entry point (builds to `packages/browser-ext/dist`).
- `mcp-bridge/`: standalone MCP bridge and `browser-cli` package with its own `pnpm-lock.yaml` outside `packages/*`.

## First-Time Setup

1. Install workspace dependencies (skip Puppeteer's bundled browser download if Chrome is already installed):

   ```bash
   PUPPETEER_SKIP_DOWNLOAD=true pnpm install --frozen-lockfile
   ```

2. Install standalone MCP bridge dependencies:

   ```bash
   pnpm --dir mcp-bridge install --ignore-workspace --frozen-lockfile
   ```

3. Build the workspace and MCP bridge:

   ```bash
   npm run build
   npm --prefix mcp-bridge run build
   ```

4. Load the extension in Chrome:
   - Open `chrome://extensions`
   - Enable **Developer mode**
   - Click **Load unpacked** and select `packages/browser-ext/dist`

## Common Commands

- **Format & lint checks**: `npm run format:check`, `npm run lint`
- **Auto-format & lint fix**: `npm run format`, `npm run lint:fix`
- **Workspace typecheck, unit tests, and build**: `npm run typecheck`, `npm run test`, `npm run build`
- Run `npm run preflight` for **workspace preflight**. It writes formatting and lint fixes (including unsafe fixes), then runs type checks and unit tests. Review the diff. Builds, MCP Bridge, and Puppeteer checks run separately.
- **Extension dev mode**: `npm run dev`
- **MCP bridge typecheck, unit tests, and build**:

  ```bash
  (cd mcp-bridge && ./node_modules/.bin/tsc --noEmit)
  pnpm exec vitest run mcp-bridge/test
  npm --prefix mcp-bridge run build
  ```

- **Puppeteer browser integration tests** (reusing local Chrome):

  ```bash
  PUPPETEER_EXECUTABLE_PATH=/path/to/chrome pnpm --filter @aipexstudio/browser-runtime test:puppeteer
  ```

## Windows Setup Notes

### Line Endings (LF)

`.gitattributes` enforces LF line endings for tracked text files across all platforms to match `.editorconfig` and Biome, even when Git is configured with `core.autocrlf=true`.

- Fresh clones automatically check out text files with LF.
- On an existing Windows checkout, unchanged files may retain CRLF. A fresh clone is the simplest option. To refresh in place, first commit or back up any work. Run the following from the repository root **after** the attributes file is committed. This rewrites tracked files, so keep local-only files backed up and avoid concurrent edits.

  ```powershell
  & {
    $state = git status --porcelain --untracked-files=normal
    if ($LASTEXITCODE -ne 0 -or $state) { throw "Start with a clean working tree." }
    git cat-file -e HEAD:.gitattributes
    if ($LASTEXITCODE -ne 0) { throw "The current commit must contain .gitattributes." }
    git rm --cached -r -q -- .
    if ($LASTEXITCODE -ne 0) { throw "Could not refresh the index." }
    git restore --source=HEAD --staged --worktree -- .
    if ($LASTEXITCODE -ne 0) { throw "Restore failed. Check git status before continuing." }
    git status --short
    git ls-files --eol -- package.json
  }
  ```

  Expect a clean status and `i/lf w/lf` for `package.json`.

### Symlinks (`CLAUDE.md`)

`CLAUDE.md` is a Git symlink pointing to `AGENTS.md`. On Windows:

1. Enable **Developer Mode** (Settings -> System -> For developers).
2. Enable symlinks for this repository and restore `CLAUDE.md` if it was checked out as a plain file (otherwise the `end-of-file-fixer` `pre-push` hook will fail):

   ```powershell
   git config --local core.symlinks true
   git restore --source=HEAD --worktree -- CLAUDE.md
   ```

### PowerShell Environment Variables

Set environment variables with `$env:...` before running commands in PowerShell:

```powershell
$env:PUPPETEER_SKIP_DOWNLOAD = "true"
pnpm install --frozen-lockfile
```

```powershell
$env:PUPPETEER_EXECUTABLE_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
pnpm --filter @aipexstudio/browser-runtime test:puppeteer
```

To typecheck the MCP bridge from the repository root in PowerShell, run

```powershell
& .\mcp-bridge\node_modules\.bin\tsc.cmd --project .\mcp-bridge\tsconfig.json --noEmit
```

### Pre-Push Hooks (`prek`)

The root `postinstall` script runs `prek install`. If it fails with `prek.exe ENOENT`, check that `@j178/prek` is allowed in `pnpm-workspace.yaml`. Try `pnpm rebuild @j178/prek` and verify with `pnpm exec prek --version`. After the executable works, rerun `pnpm install --frozen-lockfile` to finish installation and register the hook.

If the rebuild reports success but the executable is still missing, try a fresh Windows PowerShell session. An embedded terminal can cause Windows PowerShell to load an incompatible `Microsoft.PowerShell.Archive` module. If `Expand-Archive` reports an `ExtractToDirectory` overload error, temporarily put the Windows PowerShell modules first for the install.

```powershell
$previousModulePath = $env:PSModulePath
try {
  $env:PSModulePath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\Modules;$previousModulePath"
  pnpm install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw "Installation failed." }
  pnpm exec prek --version
} finally {
  $env:PSModulePath = $previousModulePath
}
```
