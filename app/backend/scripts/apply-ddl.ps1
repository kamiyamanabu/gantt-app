Param(
  [string]$Host = "localhost",
  [int]$Port = 5432,
  [string]$Database = "gantt",
  [string]$User = "postgres"
)

$ErrorActionPreference = "Stop"

Write-Host "Applying DDL to PostgreSQL..."
Write-Host "Host=$Host Port=$Port DB=$Database User=$User"

psql -h $Host -p $Port -U $User -d $Database -f "migrations/001_init.sql"
psql -h $Host -p $Port -U $User -d $Database -c "\dt"

Write-Host "DDL apply completed."
