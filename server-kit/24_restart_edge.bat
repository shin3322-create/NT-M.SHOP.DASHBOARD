@echo off
chcp 65001 >nul
title 엣지 완전히 다시 켜기 (확장팩 새 버전 적용)
echo  엣지를 완전히 끄고 다시 켭니다. 작성 중인 내용은 먼저 저장하세요.
pause
taskkill /f /im msedge.exe >nul 2>&1
timeout /t 3 >nul
start "" msedge "https://www.bmwdms.co.kr/selectHome.do"
echo.
echo  완료. DMS 화면 버튼 줄에 [미정산 금액]이 보이면 새 버전이 적용된 것입니다.
echo  안 보이면 엣지 주소창에 edge://extensions 입력 - NT DMS 확장팩의 새로고침(↻) 클릭
pause
