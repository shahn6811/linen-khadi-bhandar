$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if ($env:SHOP_DB -or $env:PORT -or $env:PUBLIC_ORIGIN) { throw "Only the default private installation is supported." }
if (Get-NetTCPConnection -LocalPort 4174 -State Listen -ErrorAction SilentlyContinue) { throw "Stop the store first." }
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$first = Read-Host 'New private owner password (12-128 characters)' -AsSecureString
$second = Read-Host 'Repeat new password' -AsSecureString
try {
  $p = [Net.NetworkCredential]::new('', $first).Password
  if ($p -cne [Net.NetworkCredential]::new('', $second).Password) {throw 'Passwords differ.'}
  node.exe backend/scripts/backup.mjs
  if ($LASTEXITCODE) {throw 'Backup failed.'}
  $p | node.exe backend/scripts/recover-owner.mjs
  if ($LASTEXITCODE) {throw 'Could not update owner.'}
} finally { $p = $null; $first.Dispose(); $second.Dispose() }
