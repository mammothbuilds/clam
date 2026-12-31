# Makes a random test key and saves it in this Windows account's settings.
# It is never shown on the screen or written to a file in this folder.
if ([Environment]::GetEnvironmentVariable('CLAM_KEY', 'User')) {
  Write-Output 'There is already a key. Nothing was changed.'
  exit 0
}

$bytes = New-Object byte[] 32
$random = [Security.Cryptography.RandomNumberGenerator]::Create()
$random.GetBytes($bytes)
$key = -join ($bytes | ForEach-Object { $_.ToString('x2') })
Write-Output 'Saving the key. Windows may take a minute or two to finish.'
[Environment]::SetEnvironmentVariable('CLAM_KEY', $key, 'User')
Write-Output 'A new key is saved. Start Clam with: npm run start:windows'
