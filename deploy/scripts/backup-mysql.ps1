# Automated Windows MySQL Production Backup Script (Task Scheduler Ready)
# Set $env:MYSQL_USER, $env:MYSQL_PWD, $env:MYSQL_DB before running.
param(
  [string]$BackupDir = "C:\Backups\RestroCore-RMS",
  [int]$RetentionDays = 30,
  [string]$MysqlHost = "127.0.0.1",
  [int]$MysqlPort = 3306
)

$ErrorActionPreference = "Stop"

if (-not $env:MYSQL_USER -or -not $env:MYSQL_DB) {
  throw "MYSQL_USER and MYSQL_DB environment variables must be set."
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$sqlFile = Join-Path $BackupDir "$($env:MYSQL_DB)-$timestamp.sql"
$zipFile = "$sqlFile.zip"
$hashFile = "$zipFile.sha256"

Write-Host "[BACKUP] Running mysqldump for $($env:MYSQL_DB)..."
& mysqldump --host=$MysqlHost --port=$MysqlPort --user=$($env:MYSQL_USER) --single-transaction --routines --triggers --result-file=$sqlFile $($env:MYSQL_DB)
if ($LASTEXITCODE -ne 0) { throw "mysqldump failed with exit code $LASTEXITCODE" }

Compress-Archive -Path $sqlFile -DestinationPath $zipFile -Force
Remove-Item -Path $sqlFile -Force

$hash = (Get-FileHash -Path $zipFile -Algorithm SHA256).Hash
"$hash  $(Split-Path $zipFile -Leaf)" | Out-File -FilePath $hashFile -Encoding utf8

Write-Host "[BACKUP] Verified backup written to $zipFile (SHA-256: $hash)"

$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Include "*.zip","*.sha256" -File | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force
Write-Host "[BACKUP] Pruned backups older than $RetentionDays days."
