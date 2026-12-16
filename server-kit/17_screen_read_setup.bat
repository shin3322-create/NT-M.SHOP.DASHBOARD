@echo off
chcp 65001 >nul
title [DMS 확장팩 2.0] 서버 설정 (화면 읽기용)
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/screen_read_setup.sh
echo.
echo 끝나면 엣지에서 NT DMS 확장팩을 새로 고침(↻) 하세요. 버전 2.0.0
pause
