#!/bin/bash
# 군산 리셉션에 최세진 매니저 추가 (이미 있으면 그대로) + 서버 상태 확인
cd /opt/nt-supabase
PW=$(grep "^POSTGRES_PASSWORD=" .env | cut -d= -f2-)
docker exec -i -e PGPASSWORD="$PW" supabase-db psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
update public.config_kv
   set value = jsonb_set(value, '{reception}', coalesce(value->'reception','[]'::jsonb) || '[{"id":"choisejin","name":"최세진","branch":"gunsan"}]'::jsonb),
       updated_at = now()
 where key = 'roster'
   and not exists (select 1 from jsonb_array_elements(coalesce(value->'reception','[]'::jsonb)) r where r->>'name' = '최세진');
select string_agg((r->>'name') || '(' || (r->>'branch') || ')', ', ') as "리셉션 명단"
  from public.config_kv, jsonb_array_elements(value->'reception') r where key = 'roster';
SQL
echo
echo "--- 서버 상태 ---"
docker compose ps --format '{{.Name}} {{.Status}}' | head -20
echo -n "내부 응답: "; curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:8000/auth/v1/health
