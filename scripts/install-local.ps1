param(
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$PluginsDir = if ($env:ANTIGRAVITY_PLUGINS_DIR) { $env:ANTIGRAVITY_PLUGINS_DIR } else { Join-Path $env:USERPROFILE '.gemini\config\plugins' }
$Dest = Join-Path $PluginsDir 'atomic-orca-cat'

function Remove-SafeDir([string]$Path) {
  if (-not (Test-Path $Path)) { return }
  $item = Get-Item $Path -Force
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    cmd /c rmdir /s /q "$Path"
  } else {
    Remove-Item -Recurse -Force $Path
  }
}

if ($Uninstall) {
  if (Test-Path $Dest) {
    Remove-SafeDir $Dest
    Write-Output "Removed $Dest"
  } else {
    Write-Output "Not installed: $Dest"
  }
  exit 0
}

# Sync in-place so live updates succeed on Windows even while the MCP server holds $Dest as CWD.
New-Item -ItemType Directory -Force -Path $Dest | Out-Null

$RootFiles = @('plugin.json', 'mcp_config.json', 'hooks.json', 'README.md', 'LICENSE')
foreach ($f in $RootFiles) {
  $src = Join-Path $RepoRoot $f
  if (Test-Path $src) { Copy-Item -Force $src (Join-Path $Dest $f) }
}

$Dirs = @('skills', 'agents', 'lib', 'server', 'scripts', 'assets')
foreach ($d in $Dirs) {
  $src = Join-Path $RepoRoot $d
  if (Test-Path $src) {
    $target = Join-Path $Dest $d
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item -Recurse -Force (Join-Path $src '*') $target
  }
}

# Copy only built ui/stage.html (skip ui/src and ui/build.mjs)
$UiSrc = Join-Path $RepoRoot 'ui\stage.html'
if (Test-Path $UiSrc) {
  $UiDest = Join-Path $Dest 'ui'
  New-Item -ItemType Directory -Force -Path $UiDest | Out-Null
  Copy-Item -Force $UiSrc (Join-Path $UiDest 'stage.html')
}

# Copy docs assets referenced by README.md (hero, crew poster, and crew badges)
$DocsDest = Join-Path $Dest 'docs'
New-Item -ItemType Directory -Force -Path $DocsDest | Out-Null
foreach ($df in @('atomic-orca-cat.jpg', 'cast.svg')) {
  $src = Join-Path (Join-Path $RepoRoot 'docs') $df
  if (Test-Path $src) { Copy-Item -Force $src (Join-Path $DocsDest $df) }
}
$DocsCast = Join-Path $RepoRoot 'docs\cast'
if (Test-Path $DocsCast) {
  $CastDest = Join-Path $DocsDest 'cast'
  New-Item -ItemType Directory -Force -Path $CastDest | Out-Null
  Copy-Item -Recurse -Force (Join-Path $DocsCast '*') $CastDest
}

Write-Output "Installed atomic-orca-cat to $Dest"
