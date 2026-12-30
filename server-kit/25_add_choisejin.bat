@echo off
chcp 65001 >nul
title 군산 리셉션 최세진 추가 + 서버 상태 확인
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/add_reception_choisejin.sh
echo.
echo --- 외부 주소 응답 (401 이면 정상) ---
curl -s -o nul -w "HTTP %{http_code}" https://nt-server.tail55a6d4.ts.net/auth/v1/health
echo.
pause
