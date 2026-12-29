@echo off
chcp 65001 >nul
title 인보이스 전 금액 집계 설정 (서버)
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/reopen_fix.sh
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/pending_amt_setup.sh
echo.
pause
