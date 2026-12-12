param(
  [int]$Port = 8080
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataFile = Join-Path $Root "dados.json"

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png"  = "image/png"
}

function Send-Response($Stream, [int]$StatusCode, [string]$StatusText, [string]$ContentType, [byte[]]$Body) {
  $header = "HTTP/1.1 $StatusCode $StatusText`r`n" +
            "Content-Type: $ContentType`r`n" +
            "Content-Length: $($Body.Length)`r`n" +
            "Cache-Control: no-store`r`n" +
            "Connection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$ips = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
  Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $_.ToString() -ne "127.0.0.1" } |
  ForEach-Object { $_.ToString() }

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Dashboard Controle de Maquinas - TRE-DF" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Acesse no PC:      http://localhost:$Port" -ForegroundColor Green
foreach ($ip in $ips) {
  Write-Host " Acesse no Celular: http://${ip}:$Port" -ForegroundColor Yellow
}
Write-Host " Dados salvos em:   $DataFile"
Write-Host " Pressione Ctrl+C para encerrar." -ForegroundColor Gray
Write-Host ""

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $stream.ReadTimeout = 5000
      $buffer = New-Object byte[] 65536
      $ms = New-Object System.IO.MemoryStream
      $headerEnd = -1
      $contentLength = 0

      while ($true) {
        $read = $stream.Read($buffer, 0, $buffer.Length)
        if ($read -le 0) { break }
        $ms.Write($buffer, 0, $read)
        $raw = [System.Text.Encoding]::ASCII.GetString($ms.ToArray())
        if ($headerEnd -eq -1) {
          $idx = $raw.IndexOf("`r`n`r`n")
          if ($idx -ge 0) {
            $headerEnd = $idx + 4
            if ($raw.Substring(0, $idx) -match "(?im)^Content-Length:\s*(\d+)") {
              $contentLength = [int]$matches[1]
            }
          }
        }
        if ($headerEnd -ne -1 -and $ms.Length -ge ($headerEnd + $contentLength)) {
          break
        }
      }

      if ($ms.Length -eq 0) { continue }
      $allBytes = $ms.ToArray()
      $headerStr = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, [Math]::Max(0, $headerEnd - 4))
      $firstLine = ($headerStr -split "`r`n")[0]
      $parts = $firstLine -split " "
      if ($parts.Length -lt 2) { continue }

      $method = $parts[0].ToUpper()
      $reqPath = ($parts[1] -split "\?")[0]

      if ($reqPath -eq "/api/data" -and $method -eq "GET") {
        $jsonBytes = [System.IO.File]::ReadAllBytes($DataFile)
        Send-Response $stream 200 "OK" "application/json; charset=utf-8" $jsonBytes
        continue
      }

      if ($reqPath -eq "/api/data" -and $method -eq "PATCH") {
        $bodyBytes = New-Object byte[] $contentLength
        [Array]::Copy($allBytes, $headerEnd, $bodyBytes, 0, $contentLength)
        $bodyText = [System.Text.Encoding]::UTF8.GetString($bodyBytes)
        $reqObj = $bodyText | ConvertFrom-Json
        $current = [System.IO.File]::ReadAllText($DataFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($reqObj.action -eq "add" -and $reqObj.item) {
          $newItem = $reqObj.item
          if ($reqObj.type -eq "sessoes") {
            $current.computadoresAntigos = @($newItem) + @($current.computadoresAntigos)
          } else {
            $current.inventario = @($newItem) + @($current.inventario)
          }
          $updatedJson = $current | ConvertTo-Json -Depth 6
          [System.IO.File]::WriteAllText($DataFile, $updatedJson, (New-Object System.Text.UTF8Encoding $false))
        } else {
          $list = if ($reqObj.type -eq "sessoes") { $current.computadoresAntigos } else { $current.inventario }
          $target = $list | Where-Object { $_.id -eq $reqObj.id } | Select-Object -First 1
          if ($target) {
            foreach ($prop in $reqObj.patch.PSObject.Properties) {
              $target.$($prop.Name) = $prop.Value
            }
            $updatedJson = $current | ConvertTo-Json -Depth 6
            [System.IO.File]::WriteAllText($DataFile, $updatedJson, (New-Object System.Text.UTF8Encoding $false))
          }
        }
        $okBytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
        Send-Response $stream 200 "OK" "application/json; charset=utf-8" $okBytes
        continue
      }

      if ($reqPath -eq "/api/data" -and $method -eq "POST") {
        $bodyBytes = New-Object byte[] $contentLength
        [Array]::Copy($allBytes, $headerEnd, $bodyBytes, 0, $contentLength)
        $bodyText = [System.Text.Encoding]::UTF8.GetString($bodyBytes)
        # Valida JSON antes de gravar
        $null = $bodyText | ConvertFrom-Json
        [System.IO.File]::WriteAllText($DataFile, $bodyText, (New-Object System.Text.UTF8Encoding $false))
        $okBytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
        Send-Response $stream 200 "OK" "application/json; charset=utf-8" $okBytes
        continue
      }

      if ($reqPath -eq "/") { $reqPath = "/index.html" }
      $relPath = $reqPath.TrimStart("/").Replace("/", "\")
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $relPath))

      if (-not $fullPath.StartsWith($Root) -or -not (Test-Path $fullPath -PathType Leaf)) {
        $notFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Send-Response $stream 404 "Not Found" "text/plain; charset=utf-8" $notFound
        continue
      }

      $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
      $mime = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
      $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
      Send-Response $stream 200 "OK" $mime $fileBytes
    } catch {
      try {
        $errBytes = [System.Text.Encoding]::UTF8.GetBytes("500 Internal Server Error")
        Send-Response $stream 500 "Internal Server Error" "text/plain; charset=utf-8" $errBytes
      } catch {}
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
