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

| Mod                       | Status  | Isolated Directory                     | Upstream Hook Points                                                                                   | Notes                                                                                                                                                                                                                  |
| ------------------------- | ------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Thin-Fork Scaffold**    | Active  | `MODS.md`, `scripts/update-mods.ps1`   | None                                                                                                   | Repo docs and one-command rebase/build script                                                                                                                                                                          |
| **Seasonal Themes**       | Active  | `apps/web/src/mods/seasonal-themes/`   | `apps/web/src/components/ChatView.tsx`, `apps/web/src/components/settings/AppearanceSettingsPanel.tsx` | 3-layer bottom-footer seasonal/holiday canvas + theme registry (`Off`, `Auto`, seasons & holidays). Reference prototype: `C:\Users\Zen\.t3\scratch\2026-12-05-hwo-hard-would-it-be-8db6fe23\seasonal-themes-demo.html` |
| **Model Picker Metadata** | Active  | `apps/web/src/mods/model-picker-meta/` | `apps/web/src/components/chat/ModelListRow.tsx`, `apps/web/src/components/chat/ModelPickerContent.tsx` | Widens picker (`max-w-108`), strips redundant `OpenRouter · org/` prefixes into clean primary/subtitle rows, and fetches/caches OpenRouter `/api/v1/models` pricing (`$/1M` in/out) and release dates.                 |
| **Popout Thread Windows** | Dropped | _(superseded in `v0.1.16`)_            | None                                                                                                   | Dropped after upstream shipped native **Settings → Labs → Thread pop-out windows** (`#49694`, `#51939`).                                                                                                               |

---

## Updating to a New Upstream Release

### Standard update (PowerShell)

```powershell
# Rebase `personal` onto the latest stable release tag
.\scripts\update-mods.ps1

# Rebase onto a specific tag or branch, then install & build the Windows installer
.\scripts\update-mods.ps1 -TargetRef v0.1.15 -Build
```

### Agent-assisted update (if a hook conflicts)

Open a thread in this project and tell the agent:

> Read `MODS.md`, fetch `upstream`, rebase `personal` onto the latest stable `v*` tag, resolve any hook conflicts by keeping our isolated `mods/` files intact, and run typecheck/build.

---

## Local Dev & Build Commands

- **Install dependencies:** `pnpm install`
- **Run desktop app in dev mode:** `pnpm dev:desktop`
- **Build desktop app:** `pnpm build:desktop`
- **Build Windows x64 installer (NSIS):** `pnpm dist:desktop:win:x64`
- **Typecheck:** `pnpm typecheck`

> Note: Check `engines.node` in `package.json` if a build complains about Node version mismatches.
