@echo off
chcp 65001 >nul
title RO 재발행 의심 계산 보완 (서버 설정)
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/reopen_fix.sh
echo.
echo 완료 문구가 나오면 끝입니다. DMS에서 [어드바이저] 또는 [미종료 RO]를 한 번 누르면 대시보드 목록이 다시 계산됩니다.
pause
