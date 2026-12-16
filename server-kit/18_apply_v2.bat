@echo off
chcp 65001 >nul
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs" & exit /b)
title [DMS 확장팩 2.0 적용] 자동 조회 중지 + 서버 설정 + VPN 확장팩 차단
echo ============================================================
echo  이 프로그램이 하는 일
echo   1) 확장팩이 2.0(화면 읽기 전용, DMS 자동 조회 없음)인지 확인
echo   2) 서버에 화면 읽기용 설정 추가
echo   3) 엣지의 VPN 확장팩(Hotspot Shield) 사용 차단
echo   4) 엣지를 다시 시작해서 2.0 적용
echo.
echo  [주의] 4단계에서 엣지 창이 모두 닫힙니다. 작성 중인 내용은 먼저 저장하세요.
echo ============================================================
pause
echo.
echo [1/4] 확장팩 버전 확인
findstr /c:"\"version\": \"2.0.0\"" "C:\NT-DMS-Ext\manifest.json" >nul
if errorlevel 1 (
  echo   [오류] C:\NT-DMS-Ext 가 2.0 이 아닙니다. 클로드에게 알려 주세요.
  pause & exit /b
)
findstr /c:"setInterval(() => run" "C:\NT-DMS-Ext\page.js" >nul && (echo   [오류] 예전 자동 조회 코드가 남아 있습니다. & pause & exit /b)
echo   OK - 2.0.0 (DMS 자동 조회 없음)
echo.
echo [2/4] 서버 설정 (화면 읽기용 RO 누적 저장)
wsl -d Ubuntu -u root --cd "%~dp0." -- bash ./scripts/screen_read_setup.sh
if errorlevel 1 (echo   [경고] 서버 설정 실패 - 서버가 켜져 있는지 확인 후 다시 실행하세요.) else (echo   OK)
echo.
echo [3/4] VPN 확장팩(Hotspot Shield) 차단
reg add "HKLM\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallBlocklist" /v 91 /t REG_SZ /d "cdbkakmeogejmlpgioplhjkaablahbmj" /f >nul && echo   OK
echo.
echo [4/4] 엣지 다시 시작
taskkill /im msedge.exe /f >nul 2>&1
timeout /t 3 >nul
start "" msedge "edge://extensions/"
timeout /t 3 >nul
start "" msedge "https://www.bmwdms.co.kr/"
echo.
echo ============================================================
echo  마지막 확인 (엣지 확장 화면)
echo   - NT DMS 확장팩 버전이 2.0.0 인지
echo   - Hotspot Shield 가 꺼져 있거나 '조직에서 차단'으로 나오는지
echo  그 다음 DMS 에 로그인하고 RO 리포트에서 [조회] -^>
echo  오른쪽 아래 "대시보드 반영: RO ○○건" 이 뜨면 완료입니다.
echo ============================================================
pause
