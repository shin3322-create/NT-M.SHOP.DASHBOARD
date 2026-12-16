# NT DMS 확장팩 원클릭 설치/업데이트 (직원 PC용)
Add-Type -AssemblyName PresentationFramework
function Msg($t, $b = 'OK') { [System.Windows.MessageBox]::Show($t, 'NT DMS 확장팩 설치', $b) }
$src  = Join-Path $PSScriptRoot 'ext'
$dest = 'C:\NT-DMS-Ext'
if (-not (Test-Path (Join-Path $src 'manifest.json'))) { Msg "설치 파일이 없습니다. zip 압축을 '모두 풀기'로 푼 뒤 다시 실행해 주세요."; exit }

$r = Msg "설치를 시작합니다.`n`n진행 중에 엣지(Edge) 창이 모두 닫혔다가 다시 열립니다.`n작성 중인 내용이 있으면 먼저 저장한 뒤 [확인]을 눌러 주세요." 'OKCancel'
if ($r -ne 'OK') { exit }

# 1) 파일 복사 (확장팩 키 포함)
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $dest -Force

# 2) VPN 확장팩(Hotspot Shield) 차단 — 관리자 확인 창에서 [예]를 눌러야 적용
$cmd = "if(!(Test-Path 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallBlocklist')){New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallBlocklist' -Force|Out-Null};" +
       "New-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallBlocklist' -Name '91' -Value 'cdbkakmeogejmlpgioplhjkaablahbmj' -PropertyType String -Force|Out-Null"
try { Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList '-NoProfile','-Command',$cmd } catch {}

# 3) 이미 설치된 PC인지 확인 (엣지 설정에 C:\NT-DMS-Ext 가 등록돼 있는지)
$installed = $false
foreach ($p in @("$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Secure Preferences", "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Preferences")) {
  if ((Test-Path $p) -and ((Get-Content $p -Raw -ErrorAction SilentlyContinue) -match 'NT-DMS-Ext')) { $installed = $true }
}

# 4) 엣지 다시 시작 (새 파일 적용)
Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

if ($installed) {
  Start-Process msedge 'https://www.bmwdms.co.kr/'
  Msg "설치(업데이트) 완료!`n`nDMS에 로그인한 뒤 리포트 화면에서 [조회]를 누르면`n오른쪽 아래에 '대시보드 반영'이 표시됩니다." | Out-Null
} else {
  Set-Clipboard -Value $dest
  Start-Process msedge 'edge://extensions/'
  Start-Sleep -Seconds 3
  Msg "이 PC는 처음 설치라서, 엣지 보안 규칙상 딱 한 번만 직접 눌러 주셔야 합니다.`n`n① 엣지 확장 화면 왼쪽 아래 [개발자 모드] 켜기`n② 위쪽 [압축 풀린 파일 로드] 클릭`n③ 폴더 선택 창 맨 위 주소칸을 클릭하고 Ctrl+V → Enter → [폴더 선택]`n   (주소 C:\NT-DMS-Ext 는 이미 복사해 두었습니다)`n`n목록에 'NT DMS 확장팩'이 보이면 끝입니다.`n다음부터는 이 설치 파일만 실행하면 자동으로 업데이트됩니다." | Out-Null
}
