@echo off
chcp 65001 >nul
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs" & exit /b)
title 로그인 없이 대시보드 서버 자동 시작 설정
echo.
echo  재부팅 후 로그인 전에도 대시보드 서버가 켜지게 설정합니다.
echo  기존 로그인 시 자동 시작은 그대로 둡니다.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\boot_start.ps1"
if errorlevel 1 (
  echo.
  echo  [오류] 설정 실패 - 이 화면을 캡처해서 보내 주세요.
) else (
  echo.
  echo  설정 완료. PC를 다시 시작한 뒤 로그인하지 말고 5분 기다렸다가
  echo  다른 PC나 휴대폰에서 대시보드 로그인이 되는지 확인하세요.
)
pause
