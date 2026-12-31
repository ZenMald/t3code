# T3 Code Personal Mods

This repository (`ZenMald/t3code`) is a **thin patch-stack fork** of `pingdotgg/t3code` built to keep small personal desktop modifications easy to rebase across upstream T3 Code releases.

## Rules of the Fork

1. **Never commit directly to `main`.**
   `main` mirrors `upstream/main`. All custom work lives on `personal` (or individual `mod/<name>` branches rebased onto the latest stable release tag).
2. **Isolate 95% of mod code in dedicated `mods/` folders.**
   - Web UI mods: `apps/web/src/mods/<mod-name>/`
   - Desktop / Electron mods: `apps/desktop/src/mods/<mod-name>/`
     New files never conflict with upstream.
3. **Keep upstream file edits to 1–3 line hook points.**
   Every edit to an upstream file should be a minimal import + mount/registration call. Record every hook point in the **Mod Ledger** below so an agent or human can re-attach it in seconds if upstream refactors that file.
4. **One mod = one clean commit (or topic branch).**
   Keep each mod cleanly separated on the `personal` stack so any single mod can be dropped when upstream ships an official equivalent.
5. **Rebase onto stable release tags** (e.g. `v0.1.14`, `v0.1.15`) rather than every `main` commit.

---

## Mod Ledger

| Mod                                   | Status                        | Isolated Directory                                                   | Upstream Hook Points                                                                                                                                                                                                                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------- | ----------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Thin-Fork Scaffold**                | Active                        | `MODS.md`, `scripts/update-mods.ps1`                                 | None                                                                                                                                                                                                                                                                           | Repo docs and one-command rebase/build script                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Seasonal Themes**                   | Active                        | `apps/web/src/mods/seasonal-themes/`                                 | `apps/web/src/components/ChatView.tsx`, `apps/web/src/components/settings/AppearanceSettingsPanel.tsx`                                                                                                                                                                         | 3-layer bottom-footer seasonal/holiday canvas + theme registry (`Off`, `Auto`, seasons & holidays). Reference prototype: `C:\Users\Zen\.t3\scratch\2026-12-05-hwo-hard-would-it-be-8db6fe23\seasonal-themes-demo.html`                                                                                                                                                                                                                                                                                                           |
| **Model Picker Metadata**             | Active                        | `apps/web/src/mods/model-picker-meta/`, `scripts/sync-aa-scores.mjs` | `apps/web/src/components/chat/ModelListRow.tsx`, `apps/web/src/components/chat/ModelPickerContent.tsx`, `apps/web/src/components/chat/ComposerModelEffort.tsx`, `apps/web/src/components/chat/ProviderModelPicker.tsx`, `apps/web/src/components/sidebar/SidebarThreadRow.tsx` | Strips redundant `OpenRouter · org/` prefixes, renders colored lab SVG icons + translucent Hermes harness pill, overlays OpenRouter pricing/dates and Artificial Analysis Intelligence index + per-task efficiency cost (`costPerTask`) from delta-synced `aa-scores.json` (including per-effort `AA IQ · $cost` badges in the Thinking Level column and tooltip).                                                                                                                                                               |
| **Compact Group Rows**                | Active                        | `apps/web/src/mods/compact-group-rows/`                              | `apps/web/src/components/sidebar/SidebarThreadRow.tsx`                                                                                                                                                                                                                         | Lets grouped (`outline`) thread rows fold their empty second line and move the provider icon inline onto the title row instead of forcing a 2-row height; tightens card row vertical padding, line heights, and `sidebarCardHeightRem` (`64px`→`48px` for 2-line cards, `82px`→`64px` for 3-line cards).                                                                                                                                                                                                                         |
| **Hermes OpenRouter Live Models**     | Active                        | `apps/web/src/mods/hermes-openrouter-models/`                        | `apps/web/src/components/chat/ModelPickerContent.tsx`, `apps/web/src/components/chat/ProviderModelPicker.tsx`                                                                                                                                                                  | Augments Hermes ACP OpenRouter pickers with live tool-capable models from OpenRouter `/api/v1/models` and auto-registers picked models in `customModels`; groups both Hermes (`openrouter:`) and OpenCode (`openrouter/`) OpenRouter models into compact collapsible lab sections (with starred favorites pinned at top), adds single-row price/speed/reasoning/sort filter pills, and enlarges the picker (`max-w-120`, `h-112`).                                                                                               |
| **Popout Thread Windows**             | Dropped                       | _(superseded in `v0.1.16`)_                                          | None                                                                                                                                                                                                                                                                           | Dropped after upstream shipped native **Settings → Labs → Thread pop-out windows** (`#49694`, `#51939`).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Picker Drag-and-Drop Order**        | Active                        | `apps/web/src/mods/picker-dnd-order/`                                | `apps/web/src/components/chat/ModelPickerSidebar.tsx`, `apps/web/src/components/chat/ModelPickerContent.tsx`, `apps/web/src/components/chat/ModelListRow.tsx`                                                                                                                  | Drag-and-drop reordering for harnesses on the left rail and models in Favorites + flat provider tabs, per-tab sort menu (Default/Custom, Smartest AA, Fastest t/s, Cheapest, Newest, Name A–Z), and a Reset to Default button in the search bar (persisted in `localStorage`).                                                                                                                                                                                                                                                   |
| **Antigravity Orchestrator Executor** | Active (server+contracts+web) | `apps/web/src/mods/agy-orchestrator-settings/`                       | `packages/contracts/src/settings.ts`, `apps/server/src/provider/antigravityAuthSupport.ts`, `apps/server/src/provider/Drivers/AntigravityDriver.ts`, `apps/web/src/components/settings/ProviderInstanceCard.tsx`, `apps/web/src/components/chat/ComposerControlsBar.tsx`       | Adds hidden `orchestratorPlanner` / `orchestratorExecutor` fields to `AntigravitySettings`, writes `orchestrator.{planner,executor}` into `<profile>/antigravity-acp/settings.json`, renders Orchestrator Model + Executor Model dropdowns in Antigravity provider settings, and replaces the model picker's right-hand `Effort` column with Planner + Executor + effort controls when an Antigravity Orchestrator model is selected (server writes require running this repo's server/desktop build, not just `apps/web/dist`). |
| **Chat Width & Expandable Tables**    | Active                        | `apps/web/src/mods/chat-width/`                                      | `apps/web/src/components/chat/MessagesTimeline.tsx`, `apps/web/src/components/chat/MarkdownTable.tsx`, `apps/web/src/components/ChatView.tsx`, `apps/web/src/components/settings/AppearanceSettingsPanel.tsx`                                                                  | Auto-expands markdown tables wider than the prose column into available canvas space (respecting the floating details card and mini player), adds a full-width table dialog / inline toggle button next to Copy table, adds draggable left/right edge handles to resize `--chat-content-max-width` live (double-click to reset), and adds Custom chat width slider + Table width mode rows under Settings → Appearance → Chat width (`localStorage`).                                                                            |

---

## Using with Official T3 Code Desktop (`v0.1.16+`)

Because all active mods are **web-only**, you do **not** need to compile a custom Electron installer. Install the official T3 Code desktop app and load this repo's built web frontend directly:

1. Build the custom frontend:
   ```powershell
   corepack pnpm install
   cd apps/web
   ..\..\node_modules\.bin\vp.cmd build
   ```
   _(Or run `..\..\node_modules\.bin\vp.cmd build --watch` to rebuild automatically on edits.)_
2. In the official T3 Code desktop app, tap **Alt** to show the menu bar and choose **View → Use Custom Frontend…** (or open the command palette and run **Use Custom Frontend…**).
3. Paste `D:\Projects\t3code-mods\apps\web\dist` and click **Trust and Use**.
   - T3 Code watches `apps/web/dist` and reloads automatically whenever you rebuild.
   - To revert at any time, choose **View → Restore Bundled Frontend**.

---

## Updating to a New Upstream Release

### Standard update (PowerShell)

```powershell
# Rebase `personal` onto the latest stable release tag and rebuild apps/web/dist
.\scripts\update-mods.ps1 -Build

# Rebase onto a specific tag matching your installed desktop version
.\scripts\update-mods.ps1 -TargetRef v0.1.16 -Build
```

### Agent-assisted update (if a hook conflicts)

Open a thread in this project and tell the agent:

> Read `MODS.md`, fetch `upstream`, rebase `personal` onto the tag matching my installed T3 Code version, resolve any hook conflicts by keeping our isolated `mods/` files intact, and rebuild `apps/web/dist`.

---

## Local Dev & Build Commands

- **Install dependencies:** `corepack pnpm install`
- **Build custom web frontend:** `cd apps/web; ..\..\node_modules\.bin\vp.cmd build` (add `--watch` for live rebuilds)
- **Live Vite dev server (optional):** `.\node_modules\.bin\vp.cmd run dev:web`
- **Check changed files:** `.\node_modules\.bin\vp.cmd run check:changed`
