# PowerShell 7 is preinstalled on GitHub's standard Ubuntu runners.
param([string]$GuidePath = (Join-Path $PSScriptRoot '../guide.json'))
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$old = Get-Content -LiteralPath $GuidePath -Raw | ConvertFrom-Json -AsHashtable
$now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$lineup = $null
foreach ($root in 'https://data.spelunkr.tv/', 'https://spelunkr.tv/broadcast/') {
    try {
        $data = Invoke-RestMethod -Uri ($root + 'lineup.json') -TimeoutSec 20
        if ($data.channels.Count -ge ($old.Count / 2)) {
            $lineup = $data.channels
            break
        }
    } catch { Write-Warning "SPELUNKR source unavailable at $root" }
}
if (!$lineup) {
    Write-Warning 'Retaining previous SPELUNKR catalogue. No complete lineup was available.'
    return
}
$channels = @{}
$changed = 0
foreach ($channel in $lineup) {
    $key = 's' + $channel.id
    try {
        $v = $channel.versions | Where-Object { $_.effectiveAtMs -le $now } |
            Sort-Object v -Descending | Select-Object -First 1
        if (!$v -or $channel.id -notmatch '^[a-z0-9_-]+$' -or !$v.epochMs) { throw 'Invalid metadata' }
        if ($old[$key] -and $old[$key].version -gt $v.v) {
            $channels[$key] = $old[$key]
            continue
        }
        $items = $old[$key].items
        if (!$items -or $old[$key].version -ne $v.v) {
            $path = "manifests/$($channel.id)/v$($v.v).json"
            if ($v.manifest -ne $path) { throw 'Unexpected manifest path' }
            $manifest = Invoke-RestMethod -Uri ($root + $path) -TimeoutSec 20
            if ($manifest.channel -ne $channel.id -or $manifest.version -ne $v.v) { throw 'Wrong version' }
            $items = @(foreach ($item in $manifest.items) {
                $file = $item.mp4 ?? $item.file
                if (!$file -or !$item.id -or !$item.title -or [double]$item.duration -le 0) { throw 'Invalid video entry' }
                $ref = [uri]::EscapeDataString($item.id) + '/' + [uri]::EscapeDataString($file)
                ,@($item.title, [double]$item.duration, $ref, [double]$item.inS, '')
            })
            $changed++
        }
        if (!$items.Count -or $v.startIndex -ge $items.Count) { throw 'Invalid start index' }
        $channels[$key] = @{
            name=$channel.name; items=$items; epoch=($v.epochMs / 1000.0)
            first=[int]$v.startIndex; version=$v.v
        }
    } catch {
        Write-Warning "Cannot refresh $key. Keeping previous listing if available."
        if ($old[$key]) { $channels[$key] = $old[$key] }
    }
}
# Keep existing remote-control numbers stable when new channels appear.
$result = [ordered]@{}
foreach ($key in $old.Keys) {
    if ($channels.ContainsKey($key)) { $result[$key] = $channels[$key] }
}
foreach ($channel in $lineup) {
    $key = 's' + $channel.id
    if ($channels.ContainsKey($key)) { $result[$key] = $channels[$key] }
}
if ($result.Count -lt ($old.Count / 2)) { throw 'Refusing incomplete archive catalogue' }
$result | ConvertTo-Json -Depth 10 -Compress | Set-Content -LiteralPath "$GuidePath.tmp" -Encoding utf8
Move-Item -LiteralPath "$GuidePath.tmp" -Destination $GuidePath -Force
Write-Output "SPELUNKR: $($result.Count) channels, $changed updated manifests"
