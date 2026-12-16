#!/bin/bash
# DMS 확장팩 2.0(화면 읽기)용: 조회된 RO 상태를 누적해 '인보이스 미종료 RO' 목록을 서버에서 계산
set -e
cd /opt/nt-supabase
PW=$(grep "^POSTGRES_PASSWORD=" .env | cut -d= -f2-)
docker exec -i -e PGPASSWORD="$PW" supabase-db psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
create table if not exists nt_private.dms_ro_seen (
  branch text not null, ro_no text not null, sa_name text, car_no text, open_date date, stat text,
  seen_at timestamptz not null default now(), primary key (branch, ro_no));

create or replace function public.dms_merge_ro(p_token text, p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  open_rows jsonb; n int;
begin
  if not public.dms_check(p_token) then raise exception 'invalid dms key' using errcode = '28000'; end if;
  -- ① 화면에 나온 RO의 최신 상태 저장 (r:RO번호 c:차량번호 b:지점 s:SA d:발행일 t:상태)
  insert into nt_private.dms_ro_seen (branch, ro_no, sa_name, car_no, open_date, stat, seen_at)
  select x->>'b', x->>'r', x->>'s', x->>'c', (x->>'d')::date, x->>'t', now()
    from jsonb_array_elements(coalesce(p_rows,'[]'::jsonb)) x
   where coalesce(x->>'r','') <> '' and coalesce(x->>'b','') <> '' and coalesce(x->>'d','') ~ '^\d{4}-\d{2}-\d{2}$'
  on conflict (branch, ro_no) do update set sa_name = excluded.sa_name, car_no = excluded.car_no,
     open_date = excluded.open_date, stat = excluded.stat, seen_at = now();
  get diagnostics n = row_count;
  delete from nt_private.dms_ro_seen where open_date < today - 200;
  -- ② 누적된 상태로 미종료 RO 목록을 다시 만들어 기존 처리(대시보드 칸·재발행 확인)에 넘김
  select coalesce(jsonb_agg(jsonb_build_object('ro_no', ro_no, 'stat', stat, 'branch', branch, 'sa_name', sa_name,
                                               'car_no', car_no, 'open_date', open_date) order by open_date), '[]'::jsonb)
    into open_rows
    from nt_private.dms_ro_seen
   where coalesce(stat,'') not in ('인보이스 완료', 'RO취소') and open_date >= today - 180;
  perform public.dms_push_open_ro(p_token, open_rows, p_rows);
  return n;
end $$;
revoke all on function public.dms_merge_ro(text, jsonb) from public;
grant execute on function public.dms_merge_ro(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
SQL
echo "완료! 화면 읽기용 RO 누적 저장이 설정되었습니다."
