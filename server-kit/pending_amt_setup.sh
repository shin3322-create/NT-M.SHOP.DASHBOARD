#!/bin/bash
# 정비 완료 후 인보이스 전 금액(정비완료·엔드컨트롤·가정산) 집계용: 화면에서 읽은 RO 금액 저장
set -e
cd /opt/nt-supabase
PW=$(grep "^POSTGRES_PASSWORD=" .env | cut -d= -f2-)
docker exec -i -e PGPASSWORD="$PW" supabase-db psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
alter table nt_private.dms_ro_seen add column if not exists amount numeric;
alter table nt_private.dms_ro_seen add column if not exists internal boolean;
alter table nt_private.dms_ro_seen add column if not exists stat_at text;
-- ③ 화면에서 읽은 RO 누적 → 미종료 목록 + 재발행 계산 (비교 대상 = 누적 최근 75일 RO 전체)
create or replace function public.dms_merge_ro(p_token text, p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  open_rows jsonb; all_rows jsonb; n int;
begin
  if not public.dms_check(p_token) then raise exception 'invalid dms key' using errcode = '28000'; end if;
  insert into nt_private.dms_ro_seen (branch, ro_no, sa_name, car_no, open_date, stat, seen_at, amount, internal, stat_at)
  select x->>'b', x->>'r', x->>'s', x->>'c', (x->>'d')::date, x->>'t', now(),
         case when coalesce(x->>'a','') ~ '^-?\d+(\.\d+)?$' then (x->>'a')::numeric end,
         (x->>'i') = '1', nullif(x->>'e','')
    from jsonb_array_elements(coalesce(p_rows,'[]'::jsonb)) x
   where coalesce(x->>'r','') <> '' and coalesce(x->>'b','') <> '' and coalesce(x->>'d','') ~ '^\d{4}-\d{2}-\d{2}$'
  on conflict (branch, ro_no) do update set sa_name = excluded.sa_name, car_no = excluded.car_no,
     open_date = excluded.open_date, stat = excluded.stat, seen_at = now(),
     amount = coalesce(excluded.amount, nt_private.dms_ro_seen.amount),
     internal = coalesce(excluded.internal, nt_private.dms_ro_seen.internal),
     stat_at = coalesce(excluded.stat_at, nt_private.dms_ro_seen.stat_at);
  get diagnostics n = row_count;
  delete from nt_private.dms_ro_seen where open_date < today - 200;
  select coalesce(jsonb_agg(jsonb_build_object('ro_no', ro_no, 'stat', stat, 'branch', branch, 'sa_name', sa_name,
                                               'car_no', car_no, 'open_date', open_date, 'seen_at', seen_at, 'amount', amount, 'internal', internal, 'stat_at', stat_at) order by open_date), '[]'::jsonb)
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
echo "완료! RO 금액 저장이 켜졌습니다. DMS에서 [미종료 RO]를 한 번 누르면 주간보고에 금액이 나옵니다."
