@echo off
chcp 65001 >nul
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs" & exit /b)
title 로그인 없이 대시보드 서버 자동 시작 설정
echo.
echo  PC가 재부팅되어 Windows 로그인 화면에 멈춰 있어도
echo  대시보드 서버가 자동으로 켜지도록 설정합니다.
echo  (기존 "로그인 시 자동 시작"은 그대로 두고 하나 더 추가합니다)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\boot_start.ps1"
if errorlevel 1 (
  echo.
  echo  [오류] 설정 실패 - 비밀번호가 틀렸거나 권한 문제입니다. 이 화면을 캡처해서 보내 주세요.
) else (
  echo.
  echo  설정 완료. 확인하려면: PC를 [다시 시작] 한 뒤 로그인하지 말고 5분 기다렸다가
  echo  다른 PC나 휴대폰에서 대시보드 로그인이 되는지 확인하세요.
)
pause
