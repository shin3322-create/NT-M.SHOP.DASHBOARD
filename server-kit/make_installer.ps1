# 서버 PC: 직원 배포용 원클릭 설치 파일(NT-DMS-Install.zip) 만들기 — 확장팩 키를 자동으로 넣음
Add-Type -AssemblyName PresentationFramework
$kit  = Split-Path $PSScriptRoot -Parent                     # C:\NT-Server\NT-Server
$key  = (Get-Content (Join-Path $kit 'data\dms_key.txt') -Raw).Trim()
$work = Join-Path $kit 'dist\NT-DMS-Install'
Remove-Item (Join-Path $kit 'dist') -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path (Join-Path $work 'ext') | Out-Null
Copy-Item (Join-Path $kit 'NT-DMS-Ext\*') (Join-Path $work 'ext') -Force
Remove-Item (Join-Path $work 'ext\install_edge.bat') -ErrorAction SilentlyContinue
Set-Content -Path (Join-Path $work 'ext\config.js') -Value ('self.NT_DMS_CONFIG = { token: "' + $key + '" };') -Encoding ASCII
Copy-Item (Join-Path $kit 'installer\install.ps1'), (Join-Path $kit 'installer\CLICK_INSTALL.bat'), (Join-Path $kit 'installer\install_chrome.ps1'), (Join-Path $kit 'installer\CLICK_INSTALL_CHROME.bat') $work -Force
$zip = Join-Path $kit 'NT-DMS-Install.zip'
Remove-Item $zip -ErrorAction SilentlyContinue
Compress-Archive -Path $work -DestinationPath $zip
# 서버 PC 자신도 바로 설치/업데이트
Start-Process explorer.exe "/select,`"$zip`""
[System.Windows.MessageBox]::Show("직원 배포용 파일을 만들었습니다.`n`n$zip`n`n· 이 zip에는 확장팩 키가 들어 있으니 단체방에 올리지 말고 각 PC에 직접 전달하세요.`n· 엣지용: CLICK_INSTALL.bat / 크롬용: CLICK_INSTALL_CHROME.bat`n· [확인]을 누르면 이 서버 PC에는 크롬용으로 설치하고 설치 확인까지 합니다.", 'NT DMS 배포 파일') | Out-Null

Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',(Join-Path $work 'install_chrome.ps1')
