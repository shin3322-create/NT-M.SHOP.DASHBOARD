# NT DMS 확장팩 원클릭 설치/업데이트 + 설치 확인 (직원 PC용)
Add-Type -AssemblyName PresentationFramework
function Msg($t, $b = 'OK', $i = 'Information') { [System.Windows.MessageBox]::Show($t, 'NT DMS 확장팩 설치', $b, $i) }
$src  = Join-Path $PSScriptRoot 'ext'
$dest = 'C:\NT-DMS-Ext'
$server = 'https://nt-server.tail55a6d4.ts.net'
$anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk0MTg5OTUyLCJleHAiOjE5NTE4Njk5NTJ9.sEMA7ifp9YdNC916Urtg57vdMjypGYTEFemKEipruzY'
# 엣지 모든 프로필(Default, Profile 1, 2 …)에서 확장팩 등록 여부 확인
function Registered {
  $root = "$env:LOCALAPPDATA\Microsoft\Edge\User Data"
  if (-not (Test-Path $root)) { return $false }
  foreach ($d in Get-ChildItem $root -Directory -ErrorAction SilentlyContinue) {
    foreach ($n in 'Secure Preferences', 'Preferences') {
      $p = Join-Path $d.FullName $n
      if ((Test-Path $p) -and ((Get-Content $p -Raw -ErrorAction SilentlyContinue) -match 'NT-DMS-Ext')) { return $true }
    }
  }
  return $false
}
if (-not (Test-Path (Join-Path $src 'manifest.json'))) { Msg "설치 파일이 없습니다.`nzip을 '모두 압축 풀기'로 푼 뒤, 풀린 폴더에서 다시 실행해 주세요." 'OK' 'Warning' | Out-Null; exit }
if ((Msg "NT DMS 확장팩을 설치합니다.`n`n진행 중 엣지(Edge) 창이 모두 닫혔다가 다시 열립니다.`n작성 중인 내용은 먼저 저장한 뒤 [확인]을 눌러 주세요." 'OKCancel') -ne 'OK') { exit }

# 1) 파일 복사 (확장팩 키 포함)
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $dest -Force

# 2) VPN 확장팩(Hotspot Shield) 차단 — 관리자 확인 창에서 [예]
$k = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallBlocklist'
$cmd = "if(!(Test-Path '$k')){New-Item '$k' -Force|Out-Null}; New-ItemProperty '$k' -Name '91' -Value 'cdbkakmeogejmlpgioplhjkaablahbmj' -PropertyType String -Force|Out-Null"
try { Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList '-NoProfile','-Command',$cmd } catch {}

# 3) 엣지 다시 시작 (새 파일 적용)
Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

# 4) 처음 설치하는 PC: 엣지 '개발자 모드'를 미리 켜 두고, 확장 화면을 크게 열어 '압축 풀린 항목 로드'만 누르게 함
if (-not (Registered)) {
  # 엣지가 꺼진 상태에서 모든 프로필의 개발자 모드 설정을 켬
  $root = "$env:LOCALAPPDATA\Microsoft\Edge\User Data"
  foreach ($d in Get-ChildItem $root -Directory -ErrorAction SilentlyContinue) {
    $p = Join-Path $d.FullName 'Preferences'
    if (-not (Test-Path $p)) { continue }
    try {
      $t = [IO.File]::ReadAllText($p)
      if ($t -match '"developer_mode"\s*:\s*false') { $t = $t -replace '"developer_mode"\s*:\s*false', '"developer_mode":true' }
      elseif ($t -notmatch '"developer_mode"') {
        if ($t -match '"extensions"\s*:\s*\{') { $t = $t -replace '"extensions"\s*:\s*\{', '"extensions":{"ui":{"developer_mode":true},' }
      }
      [IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding($false)))
    } catch {}
  }
  Set-Clipboard -Value $dest
  # 창을 최대화해서 열어야 왼쪽 메뉴(개발자 모드)가 접히지 않음
  Start-Process msedge -ArgumentList '--new-window','--start-maximized','edge://extensions/'
  Start-Sleep -Seconds 3
  Add-Type -AssemblyName System.Windows.Forms
  $f = New-Object Windows.Forms.Form
  $f.Text = 'NT DMS 확장팩 설치 - 마지막 1단계'; $f.TopMost = $true; $f.StartPosition = 'Manual'
  $f.Size = New-Object Drawing.Size(460, 330); $f.FormBorderStyle = 'FixedDialog'; $f.MaximizeBox = $false
  $wa = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $f.Location = New-Object Drawing.Point(($wa.Right - 480), ($wa.Bottom - 350))
  $l = New-Object Windows.Forms.Label; $l.Font = New-Object Drawing.Font('Malgun Gothic', 11)
  $l.Location = New-Object Drawing.Point(16, 12); $l.Size = New-Object Drawing.Size(420, 220)
  $l.Text = "개발자 모드는 자동으로 켜 두었습니다.`n`n① 엣지 확장 화면 맨 위의`n    [압축 풀린 항목 로드] 버튼 클릭`n② 폴더 선택 창 아래 '폴더' 칸에 Ctrl+V → [폴더 선택]`n    (C:\NT-DMS-Ext 는 이미 복사해 두었습니다)`n`n※ 버튼이 안 보이면: 왼쪽 위 ☰ 메뉴 → 맨 아래 [개발자 모드] 켜기`n다 하면 아래 [완료]를 누르세요."
  $bt = New-Object Windows.Forms.Button; $bt.Text = '완료'; $bt.Font = New-Object Drawing.Font('Malgun Gothic', 11, [Drawing.FontStyle]::Bold)
  $bt.Size = New-Object Drawing.Size(120, 40); $bt.Location = New-Object Drawing.Point(160, 238); $bt.DialogResult = 'OK'
  $f.Controls.Add($l); $f.Controls.Add($bt); $f.AcceptButton = $bt
  $timer = New-Object Windows.Forms.Timer; $timer.Interval = 2000
  $timer.Add_Tick({ if (Registered) { $timer.Stop(); $f.DialogResult = 'OK'; $f.Close() } })   # 등록되면 자동으로 닫힘
  $timer.Start(); $f.ShowDialog() | Out-Null; $timer.Stop()
  for ($i = 0; $i -lt 10 -and -not (Registered); $i++) { Start-Sleep -Seconds 2 }
  if (-not (Registered)) { Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process; Start-Sleep -Seconds 3 }
}
Start-Process msedge 'https://www.bmwdms.co.kr/'

# 5) 설치 확인
$ok = @(); $bad = @()
$ver = ''; try { $ver = ((Get-Content (Join-Path $dest 'manifest.json') -Raw) | ConvertFrom-Json).version } catch {}
if ($ver) { $ok += "확장팩 파일: 버전 $ver" } else { $bad += "확장팩 파일이 C:\NT-DMS-Ext 에 없습니다" }
if (Registered) { $ok += "엣지에 확장팩 등록됨" } else { $bad += "엣지에 등록 안 됨 → 이 설치 파일을 다시 실행해 ①②③을 진행하세요" }
$token = ''; try { if ((Get-Content (Join-Path $dest 'config.js') -Raw) -match 'token:\s*"([^"]+)"') { $token = $Matches[1] } } catch {}
if (-not $token) { $bad += "확장팩 키 없음 → 지점장에게 새 설치 파일을 받으세요" }
else {
  try {
    $body = @{ p_token = $token; p_sa_ids = @(); p_rc_ids = @() } | ConvertTo-Json
    $res = Invoke-RestMethod -Uri "$server/rest/v1/rpc/dms_pull" -Method Post -ContentType 'application/json' -Headers @{ apikey = $anon; Authorization = "Bearer $anon" } -Body $body -TimeoutSec 15
    $ok += "대시보드 서버 연결·확장팩 키 정상"
  } catch { $bad += "대시보드 서버 연결 실패 (서버 노트북이 꺼져 있거나 키 오류) → 지점장에게 문의" }
}
if (Test-Path "$k") { if ((Get-ItemProperty $k -ErrorAction SilentlyContinue).'91') { $ok += "VPN 확장팩 차단됨" } else { $bad += "VPN 확장팩 차단 안 됨 (관리자 [예]를 안 누름) — 설치에는 지장 없음" } }
else { $bad += "VPN 확장팩 차단 안 됨 (관리자 [예]를 안 누름) — 설치에는 지장 없음" }

$text = "설치 확인 결과`n`n" + (($ok | ForEach-Object { "✅ $_" }) -join "`n")
if ($bad.Count) { $text += "`n" + (($bad | ForEach-Object { "⚠️ $_" }) -join "`n") }
$text += "`n`n사용법: DMS 로그인 후 화면의 [리셉션] 또는 [어드바이저] 버튼을 누르세요.`n오늘 날짜로 조회되고 대시보드에 자동 반영됩니다."
$icon = 'Information'; if ($bad | Where-Object { $_ -notmatch 'VPN' }) { $icon = 'Warning' }
Msg $text 'OK' $icon | Out-Null
