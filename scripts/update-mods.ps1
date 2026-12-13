<#
.SYNOPSIS
    Fetches upstream T3 Code releases and rebases the `personal` mod stack onto the latest stable tag.
.EXAMPLE
    .\scripts\update-mods.ps1
    .\scripts\update-mods.ps1 -TargetRef v0.1.15 -Build
    .\scripts\update-mods.ps1 -TargetRef upstream/main
#>
[CmdletBinding()]
param(
    [string]$TargetRef,
    [switch]$Build,
    [switch]$IncludeNightly
)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    $status = git status --porcelain
    if ($status) {
        throw "Working tree is not clean. Commit or stash your changes before rebasing."
    }

    $currentBranch = (git rev-parse --abbrev-ref HEAD).Trim()
    if ($currentBranch -eq 'main') {
        throw "Currently on 'main'. Switch to 'personal' (or a mod branch) before running this script."
    }

    Write-Host "Fetching upstream main and tags..." -ForegroundColor Cyan
    git fetch upstream main --tags
    if ($LASTEXITCODE -ne 0) { throw "git fetch failed." }

    if (-not $TargetRef) {
        $tags = git tag --list "v*" --sort=-v:refname
        if (-not $IncludeNightly) {
            $tags = $tags | Where-Object { $_ -notmatch '-(nightly|alpha|beta|rc)' }
        }
        $TargetRef = ($tags | Select-Object -First 1)
        if (-not $TargetRef) {
            throw "Could not find a matching upstream release tag. Pass -TargetRef explicitly."
        }
    }

    Write-Host "Rebasing '$currentBranch' onto '$TargetRef'..." -ForegroundColor Cyan
    git rebase $TargetRef
    if ($LASTEXITCODE -ne 0) {
        Write-Host ""
        Write-Host "Rebase paused due to conflicts." -ForegroundColor Yellow
        Write-Host "Resolve conflicts (see MODS.md for hook points), then run: git rebase --continue" -ForegroundColor Yellow
        exit 1
    }

    Write-Host "Rebase onto '$TargetRef' succeeded cleanly!" -ForegroundColor Green

    if ($Build) {
        Write-Host "Installing dependencies..." -ForegroundColor Cyan
        corepack pnpm install
        if ($LASTEXITCODE -ne 0) { throw "pnpm install failed." }

        Write-Host "Building custom web frontend (apps/web/dist)..." -ForegroundColor Cyan
        Push-Location (Join-Path $repoRoot "apps\web")
        try {
            & (Join-Path $repoRoot "node_modules\.bin\vp.cmd") build
            if ($LASTEXITCODE -ne 0) { throw "Web frontend build failed." }
        }
        finally {
            Pop-Location
        }

        Write-Host "Build completed! Official T3 Code will auto-reload apps\web\dist." -ForegroundColor Green
    }
}
finally {
    Pop-Location
}
