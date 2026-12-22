#!/bin/bash
# RO 재발행 의심 계산 보완 + 미종료 RO에 'DMS 마지막 확인 시각' 추가 (확장팩 2.x 화면 읽기용)
#  - 재발행 비교 대상을 '방금 조회한 한 쪽'이 아니라 서버에 누적된 최근 75일 RO 전체로 계산
#  - RO번호는 지점마다 따로 매겨지므로 지점+RO번호로 구분
set -e
cd /opt/nt-supabase
PW=$(grep "^POSTGRES_PASSWORD=" .env | cut -d= -f2-)
docker exec -i -e PGPASSWORD="$PW" supabase-db psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
-- ① 감시 목록 기본키를 (지점, RO번호)로
update nt_private.dms_ro_watch set branch = '' where branch is null;
alter table nt_private.dms_ro_watch alter column branch set default '';
alter table nt_private.dms_ro_watch alter column branch set not null;
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'dms_ro_watch_pkey'
             and conrelid = 'nt_private.dms_ro_watch'::regclass
             and array_length(conkey,1) = 1) then
    alter table nt_private.dms_ro_watch drop constraint dms_ro_watch_pkey;
    alter table nt_private.dms_ro_watch add primary key (branch, ro_no);
  end if;
end $$;

-- ② 미종료 목록 + 재발행 의심 계산 (p_all = 누적 RO 전체, 짧은 키 r c b s d t)
create or replace function public.dms_push_open_ro(p_token text, p_rows jsonb, p_all jsonb default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  rows jsonb := coalesce(p_rows, '[]'::jsonb);
  flags jsonb;
begin
  if not public.dms_check(p_token) then raise exception 'invalid dms key' using errcode = '28000'; end if;

  insert into public.config_kv (key, value, updated_at)
  values ('dms_open_ro', jsonb_build_object('at', now(), 'rows', rows), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  if p_all is null then return jsonb_array_length(rows); end if;

  -- 7일 초과 미종료 RO를 감시 목록에 등록 (다시 열려 있으면 종료 표시 해제)
  insert into nt_private.dms_ro_watch (branch, ro_no, sa_name, car_no, open_date)
  select coalesce(r->>'branch',''), r->>'ro_no', r->>'sa_name', replace(coalesce(r->>'car_no',''), ' ', ''), (r->>'open_date')::date
    from jsonb_array_elements(rows) r
   where coalesce(r->>'ro_no','') <> '' and coalesce(r->>'open_date','') ~ '^\d{4}-\d{2}-\d{2}$'
     and today - (r->>'open_date')::date > 7
  on conflict (branch, ro_no) do update set closed_at = null, closed_stat = null,
     car_no = excluded.car_no, sa_name = excluded.sa_name;

  -- 감시 중인 RO가 '인보이스 완료' 또는 'RO취소'가 되면 종료로 기록
  update nt_private.dms_ro_watch w
     set closed_at = now(), closed_stat = a->>'t'
    from jsonb_array_elements(p_all) a
   where w.closed_at is null and a->>'r' = w.ro_no and coalesce(a->>'b','') = w.branch
     and a->>'t' in ('인보이스 완료', 'RO취소');

  -- 종료 후 7일 안에 같은 차량번호로 새 RO가 발행된 건 = 재발행 의심
  select coalesce(jsonb_agg(q.x order by q.x->>'closed_at' desc), '[]'::jsonb) into flags from (
    select jsonb_build_object(
             'branch', w.branch, 'car_no', w.car_no,
             'old_ro', w.ro_no, 'old_sa', w.sa_name, 'old_open', w.open_date,
             'closed_at', w.closed_at, 'closed_stat', w.closed_stat,
             'old_days', (w.closed_at at time zone 'Asia/Seoul')::date - w.open_date,
             'new_ro', a->>'r', 'new_sa', a->>'s', 'new_open', a->>'d', 'new_stat', a->>'t') as x
      from nt_private.dms_ro_watch w
      join jsonb_array_elements(p_all) a on replace(coalesce(a->>'c',''), ' ', '') = w.car_no
       and not (a->>'r' = w.ro_no and coalesce(a->>'b','') = w.branch)
     where w.closed_at is not null and w.closed_at > now() - interval '60 days' and w.car_no <> ''
       and coalesce(a->>'t','') <> 'RO취소' and coalesce(a->>'d','') ~ '^\d{4}-\d{2}-\d{2}$'
       and (a->>'d')::date > w.open_date
       and (a->>'d')::date <= (w.closed_at at time zone 'Asia/Seoul')::date + 7
  ) q;
  insert into public.config_kv (key, value, updated_at)
  values ('dms_reopen_ro', jsonb_build_object('at', now(), 'rows', flags), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  delete from nt_private.dms_ro_watch where closed_at < now() - interval '120 days';
  return jsonb_array_length(rows);
end $$;
revoke all on function public.dms_push_open_ro(text, jsonb, jsonb) from public;
grant execute on function public.dms_push_open_ro(text, jsonb, jsonb) to anon, authenticated;

-- ③ 화면에서 읽은 RO 누적 → 미종료 목록 + 재발행 계산 (비교 대상 = 누적 최근 75일 RO 전체)
create or replace function public.dms_merge_ro(p_token text, p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  open_rows jsonb; all_rows jsonb; n int;
begin
  if not public.dms_check(p_token) then raise exception 'invalid dms key' using errcode = '28000'; end if;
  insert into nt_private.dms_ro_seen (branch, ro_no, sa_name, car_no, open_date, stat, seen_at)
  select x->>'b', x->>'r', x->>'s', x->>'c', (x->>'d')::date, x->>'t', now()
    from jsonb_array_elements(coalesce(p_rows,'[]'::jsonb)) x
   where coalesce(x->>'r','') <> '' and coalesce(x->>'b','') <> '' and coalesce(x->>'d','') ~ '^\d{4}-\d{2}-\d{2}$'
  on conflict (branch, ro_no) do update set sa_name = excluded.sa_name, car_no = excluded.car_no,
     open_date = excluded.open_date, stat = excluded.stat, seen_at = now();
  get diagnostics n = row_count;
  delete from nt_private.dms_ro_seen where open_date < today - 200;
  select coalesce(jsonb_agg(jsonb_build_object('ro_no', ro_no, 'stat', stat, 'branch', branch, 'sa_name', sa_name,
                                               'car_no', car_no, 'open_date', open_date, 'seen_at', seen_at) order by open_date), '[]'::jsonb)
    into open_rows
    from nt_private.dms_ro_seen
   where coalesce(stat,'') not in ('인보이스 완료', 'RO취소') and open_date >= today - 180;
  select coalesce(jsonb_agg(jsonb_build_object('r', ro_no, 'c', car_no, 'b', branch, 's', sa_name, 'd', open_date, 't', stat)), '[]'::jsonb)
    into all_rows
    from nt_private.dms_ro_seen
   where open_date >= today - 75;
  perform public.dms_push_open_ro(p_token, open_rows, all_rows);
  return n;
end $$;
revoke all on function public.dms_merge_ro(text, jsonb) from public;
grant execute on function public.dms_merge_ro(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
SQL
echo "완료! RO 재발행 의심 계산이 보완되었습니다."
