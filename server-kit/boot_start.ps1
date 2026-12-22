# 로그인 없이도 PC가 켜지면 대시보드 서버(WSL+Docker+Supabase)가 시작되도록 예약 작업 등록
$ErrorActionPreference = 'Stop'
$user = "$env:USERDOMAIN\$env:USERNAME"
Write-Host ""
Write-Host "  이 PC의 Windows 로그인 비밀번호를 입력하세요. (화면에 표시되지 않습니다)" -ForegroundColor Yellow
Write-Host "  계정: $user"
Write-Host "  (PIN이 아니라 비밀번호입니다. 비밀번호를 바꾸면 이 파일을 다시 실행해야 합니다)"
$sec = Read-Host "  비밀번호" -AsSecureString
$pw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))

$act = New-ScheduledTaskAction -Execute 'C:\Windows\System32\wsl.exe' -Argument '-d Ubuntu -u root -- bash /opt/nt-kit/keepalive.sh'
$set = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances Parallel -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

# ① PC 켜짐 1분 뒤 서버 시작 (로그인 안 해도)
$t1 = New-ScheduledTaskTrigger -AtStartup; $t1.Delay = 'PT1M'
Register-ScheduledTask -TaskName 'NT-Supabase-Boot' -Action $act -Trigger $t1 -Settings $set -User $user -Password $pw -RunLevel Highest -Force | Out-Null
Write-Host "  [OK] PC 켜지면 서버 자동 시작 (로그인 불필요)" -ForegroundColor Green

# ② 5분마다 서버 감시 (로그인 안 해도)
$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName 'NT-Supabase-Watchdog-Boot' -Action $act -Trigger $t2 -Settings $set -User $user -Password $pw -RunLevel Highest -Force | Out-Null
Write-Host "  [OK] 5분마다 서버 감시 (로그인 불필요)" -ForegroundColor Green
$pw = $null

# ③ Tailscale(외부 주소)이 로그인 없이도 연결되게
$ts = 'C:\Program Files\Tailscale\tailscale.exe'
if (Test-Path $ts) {
  & $ts set --unattended=true 2>&1 | Out-Null
  Write-Host "  [OK] Tailscale 무인 모드 (로그인 없이 외부 주소 유지)" -ForegroundColor Green
} else { Write-Host "  [주의] Tailscale을 찾지 못했습니다" -ForegroundColor Red }

# ④ 바로 한 번 실행해서 등록 확인
Start-ScheduledTask -TaskName 'NT-Supabase-Boot'
Start-Sleep -Seconds 20
$i = Get-ScheduledTaskInfo -TaskName 'NT-Supabase-Boot'
$state = (Get-ScheduledTask -TaskName 'NT-Supabase-Boot').State
Write-Host ""
Write-Host "  작업 상태: $state (Running 이면 정상) / 결과 코드: $($i.LastTaskResult)"
$r = $null; try { $r = (Invoke-WebRequest -UseBasicParsing 'https://nt-server.tail55a6d4.ts.net/auth/v1/health' -TimeoutSec 15).StatusCode } catch { $r = $_.Exception.Message }
Write-Host "  대시보드 서버 응답: $r (401 또는 200 이면 정상)"
