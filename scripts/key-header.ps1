# Hands Claude Code the key from this Windows account's settings, so the key is
# never written in .mcp.json and the app does not need a restart to see it.
$key = [Environment]::GetEnvironmentVariable('CLAM_KEY', 'User')
if (-not $key) { exit 1 }
Write-Output (@{ Authorization = "Bearer $key" } | ConvertTo-Json -Compress)
