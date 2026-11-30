[CmdletBinding()]
param(
  [string]$InstallDir = ""
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$ReleaseBaseUrl = "https://gamesvibe.app/downloads/vibehub-cli/latest"
$ExpectedFileName = "vibehub-windows-x64.exe"
$MaximumDownloadAttempts = 3

function Invoke-VibeHubRetry {
  param(
    [Parameter(Mandatory = $true)]
    [scriptblock]$Operation,
    [Parameter(Mandatory = $true)]
    [string]$Description
  )

  for ($attempt = 1; $attempt -le $MaximumDownloadAttempts; $attempt++) {
    try {
      return & $Operation
    } catch {
      if ($attempt -eq $MaximumDownloadAttempts) {
        throw
      }
      Write-Warning "$Description 失败，将重试（$attempt/$MaximumDownloadAttempts）：$($_.Exception.Message)"
      Start-Sleep -Seconds (2 * $attempt)
    }
  }
}

function Get-VibeHubSha256 {
  param(
    [Parameter(Mandatory = $true)]
    [string]$LiteralPath
  )

  if (Get-Command Get-FileHash -ErrorAction SilentlyContinue) {
    return (Get-FileHash -Algorithm SHA256 -LiteralPath $LiteralPath).Hash.ToLowerInvariant()
  }

  # 某些精简 Windows PowerShell 环境没有 Get-FileHash；使用 .NET 计算同一摘要。
  $stream = [System.IO.File]::OpenRead($LiteralPath)
  $sha256 = [System.Security.Cryptography.SHA256]::Create()
  try {
    return ([System.BitConverter]::ToString($sha256.ComputeHash($stream))).Replace("-", "").ToLowerInvariant()
  } finally {
    $sha256.Dispose()
    $stream.Dispose()
  }
}

if (-not [Environment]::Is64BitOperatingSystem) {
  throw "VibeHub CLI 当前仅支持 64 位 Windows。"
}

if (-not $InstallDir) {
  if (-not $env:LOCALAPPDATA) {
    throw "无法确定 LOCALAPPDATA，不能选择用户级安装目录。"
  }
  $InstallDir = Join-Path $env:LOCALAPPDATA "VibeHub\bin"
}

$manifest = Invoke-VibeHubRetry -Description "获取 VibeHub CLI 发布清单" -Operation {
  Invoke-RestMethod -UseBasicParsing -TimeoutSec 30 -Uri "$ReleaseBaseUrl/manifest.json"
}
if ($manifest.schema -ne "vibehub-cli-release-v1") {
  throw "VibeHub CLI 发布清单格式不受支持。"
}
if ($manifest.platform -ne "windows" -or $manifest.architecture -ne "x64") {
  throw "VibeHub CLI 发布清单平台不匹配。"
}
if ($manifest.fileName -ne $ExpectedFileName) {
  throw "VibeHub CLI 发布清单文件名无效。"
}
if ($manifest.sha256 -notmatch "^[a-f0-9]{64}$") {
  throw "VibeHub CLI 发布清单 SHA-256 无效。"
}

$destinationPath = Join-Path $InstallDir $ExpectedFileName
if (Test-Path -LiteralPath $destinationPath) {
  $installedHash = Get-VibeHubSha256 -LiteralPath $destinationPath
  if ($installedHash -eq $manifest.sha256) {
    Write-Output "VibeHub CLI 已是最新版本：$($manifest.compiledVersion)"
    Write-Output "VIBEHUB_CLI_PATH=$destinationPath"
    exit 0
  }
}

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
$temporaryPath = "$destinationPath.download-$([Guid]::NewGuid().ToString('N'))"

try {
  Write-Output "正在下载 VibeHub CLI：$($manifest.compiledVersion)（$($manifest.size) bytes）"
  Invoke-VibeHubRetry -Description "下载 VibeHub CLI" -Operation {
    if (Test-Path -LiteralPath $temporaryPath) {
      Remove-Item -LiteralPath $temporaryPath -Force
    }
    Invoke-WebRequest `
      -UseBasicParsing `
      -TimeoutSec 90 `
      -Uri "$ReleaseBaseUrl/$ExpectedFileName" `
      -OutFile $temporaryPath
  } | Out-Null
  $downloadedFile = Get-Item -LiteralPath $temporaryPath
  if ([int64]$manifest.size -ne $downloadedFile.Length) {
    throw "VibeHub CLI 文件大小校验失败。"
  }
  $downloadedHash = Get-VibeHubSha256 -LiteralPath $temporaryPath
  if ($downloadedHash -ne $manifest.sha256) {
    throw "VibeHub CLI SHA-256 校验失败，已拒绝安装。"
  }
  Move-Item -LiteralPath $temporaryPath -Destination $destinationPath -Force
} finally {
  if (Test-Path -LiteralPath $temporaryPath) {
    Remove-Item -LiteralPath $temporaryPath -Force
  }
}

Write-Output "VibeHub CLI 安装成功：$($manifest.compiledVersion)"
Write-Output "VIBEHUB_CLI_PATH=$destinationPath"
