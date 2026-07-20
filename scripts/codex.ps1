<#
.SYNOPSIS
  Delegate an implementation task to the Codex CLI (OpenAI, Codex Pro account).

.DESCRIPTION
  Thin wrapper around `codex exec` used as the project's IMPLEMENTER.
  Claude acts as planner and reviewer; Codex writes the code.

  - Runs non-interactively (no approval prompts) in workspace-write sandbox,
    so Codex may edit files in this repo but not outside it.
  - Writes Codex's final message to .codex/last-message.txt.
  - Exit code is propagated from codex so the caller can detect failures
    (quota / usage-limit / auth errors -> non-zero).

.PARAMETER Task
  The implementation spec. May be passed as an argument or piped via stdin.
  Prefer a detailed spec: goal, files to touch, constraints, acceptance checks.

.EXAMPLE
  ./scripts/codex.ps1 "Add a Reset button to Settings that clears all transactions."

.EXAMPLE
  Get-Content spec.md -Raw | ./scripts/codex.ps1
#>
[CmdletBinding()]
param(
  [Parameter(Position = 0, ValueFromRemainingArguments = $true)]
  [string[]]$Task,

  [string]$Model,                       # optional model override, e.g. gpt-5.6-sol
  [ValidateSet('read-only', 'workspace-write', 'danger-full-access')]
  [string]$Sandbox = 'workspace-write'
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

# Collect the task from args or stdin.
$prompt = if ($Task) { $Task -join ' ' } else { [Console]::In.ReadToEnd() }
if ([string]::IsNullOrWhiteSpace($prompt)) {
  Write-Error 'No task provided. Pass a spec as an argument or via stdin.'
  exit 2
}

$outDir = Join-Path $repoRoot '.codex'
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }
$lastMsg = Join-Path $outDir 'last-message.txt'

$codexArgs = @(
  'exec',
  '--sandbox', $Sandbox,
  '--skip-git-repo-check',
  '-o', $lastMsg
)
if ($Model) { $codexArgs += @('-m', $Model) }
$codexArgs += $prompt

Write-Host "==> Delegating to Codex ($Sandbox)..." -ForegroundColor Cyan
& codex @codexArgs
$code = $LASTEXITCODE

if ($code -ne 0) {
  Write-Host ""
  Write-Host "==> Codex exited with code $code." -ForegroundColor Yellow
  Write-Host "    If this is a usage/quota/rate-limit error, STOP and confirm with the user before implementing manually." -ForegroundColor Yellow
}
exit $code
