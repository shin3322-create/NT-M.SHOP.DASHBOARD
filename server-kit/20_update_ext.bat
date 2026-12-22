@echo off
chcp 65001 >nul
title NT DMS 확장팩 업데이트 (GitHub에서 최신 파일 받기)
echo.
echo  NT DMS 확장팩을 최신 버전으로 업데이트합니다. (확장팩 키는 그대로 유지)
echo  진행 중 엣지/크롬 창이 닫혔다가 다시 열립니다. 작성 중인 내용은 먼저 저장하세요.
echo.
pause
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$base='https://raw.githubusercontent.com/shin3322-create/NT-M.SHOP.DASHBOARD/main';" ^
  "$files='manifest.json','page.js','topui.js','background.js','bridge.js','popup.html','popup.js';" ^
  "$dests=@('C:\NT-DMS-Ext','C:\NT-Server\NT-Server\NT-DMS-Ext') | Where-Object { Test-Path $_ };" ^
  "$tmp=Join-Path $env:TEMP 'nt-dms-upd'; New-Item -ItemType Directory -Force $tmp | Out-Null;" ^
  "foreach($f in $files){ Invoke-WebRequest -UseBasicParsing \"$base/dms-extension/$f\" -OutFile (Join-Path $tmp $f) };" ^
  "foreach($d in $dests){ foreach($f in $files){ Copy-Item (Join-Path $tmp $f) $d -Force } };" ^
  "$inst='C:\NT-Server\NT-Server\installer'; if(Test-Path $inst){ foreach($f in 'install.ps1','CLICK_INSTALL.bat','install_chrome.ps1','CLICK_INSTALL_CHROME.bat'){ Invoke-WebRequest -UseBasicParsing \"$base/server-kit/installer/$f\" -OutFile (Join-Path $inst $f) } };" ^
  "$v=(Get-Content (Join-Path $tmp 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version;" ^
  "Get-Process msedge,chrome -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2;" ^
  "Start-Process msedge 'https://www.bmwdms.co.kr/';" ^
  "Write-Host ''; Write-Host ('  완료: 확장팩 버전 ' + $v + ' (' + ($dests -join ', ') + ')') -ForegroundColor Green"
if errorlevel 1 (
  echo.
  echo  [오류] 업데이트 실패 - 인터넷 연결을 확인하거나 이 화면을 캡처해서 보내 주세요.
)
echo.
pause
