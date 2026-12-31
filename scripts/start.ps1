# Starts Clam with the key from this Windows account's settings.
$env:CLAM_KEY = [Environment]::GetEnvironmentVariable('CLAM_KEY', 'User')
Set-Location (Split-Path $PSScriptRoot)
node node_modules/tsx/dist/cli.mjs src/main.ts
