# Atalhos globais do Golem TTS (Windows): Alt+P pausar/continuar, Alt+N pular,
# Alt+L ligar/desligar, Alt+M silencio, Alt+R repetir a ultima fala.
# Funciona com qualquer programa na frente. Le o estado das teclas e avisa o
# motor local; nao grava nada, nao manda nada para fora do PC.
param([int]$Port = 4322)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class GolemKeys {
  [DllImport("user32.dll")]
  public static extern short GetAsyncKeyState(int vKey);
}
"@
# VK: ALT=0x12 P=0x50 N=0x4E L=0x4C M=0x4D R=0x52
$map = @{ 0x50 = 'toggle'; 0x4E = 'skip'; 0x4C = 'toggle'; 0x4D = 'mute'; 0x52 = 'repeat' }
$down = @{}
while ($true) {
  $alt = ([GolemKeys]::GetAsyncKeyState(0x12) -band 0x8000) -ne 0
  foreach ($vk in $map.Keys) {
    $pressed = $alt -and (([GolemKeys]::GetAsyncKeyState($vk) -band 0x8000) -ne 0)
    if ($pressed -and -not $down[$vk]) {
      $body = @{ action = $map[$vk] } | ConvertTo-Json -Compress
      try {
        Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/hotkey" -Method Post -Body $body -ContentType 'application/json' -TimeoutSec 2 | Out-Null
      } catch {}
    }
    $down[$vk] = $pressed
  }
  Start-Sleep -Milliseconds 80
}
