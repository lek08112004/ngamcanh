-- Aurora Vale: check that one user cannot read or write another user's save.
-- Run in the Supabase SQL Editor after both migrations in supabase/migrations/. It changes nothing:
-- everything happens inside one transaction that is rolled back at the end. Each check prints a
-- row 'ok' or 'FAIL' into a temporary table, shown at the end. (Two made-up users are created inside the transaction and vanish with it.)
begin;

-- every check writes one row here; the last statement before the rollback shows them all
create temp table rls_check (n serial, check_name text, result text) on commit drop;
grant insert, select on rls_check to authenticated, anon;
grant usage on sequence rls_check_n_seq to authenticated, anon;

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'rls-test-a@example.invalid'),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'rls-test-b@example.invalid');

-- user A writes a first copy, then a second (revision 1 -> 2)
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into rls_check (check_name, result) select 'A first copy is revision 1', case when public.put_save('{"v":1,"t":1}'::jsonb, 0) = 1 then 'ok' else 'FAIL' end;
insert into rls_check (check_name, result) select 'A second copy is revision 2', case when public.put_save('{"v":1,"t":2}'::jsonb, 1) = 2 then 'ok' else 'FAIL' end;
insert into rls_check (check_name, result) select 'A writing on an old revision is a conflict', case when public.put_save('{"v":1,"t":3}'::jsonb, 1) = -1 then 'ok' else 'FAIL' end;
insert into rls_check (check_name, result) select 'A cannot make a second first copy', case when public.put_save('{"v":1,"t":3}'::jsonb, 0) = -1 then 'ok' else 'FAIL' end;

-- user B: sees nothing of A, cannot change or delete A's row, cannot write on A's revision
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into rls_check (check_name, result) select 'B sees no save of A', case when (select count(*) from public.saves) = 0 then 'ok' else 'FAIL' end;
with u as (update public.saves set doc = '{"x":1}' where user_id = '00000000-0000-4000-8000-00000000000a' returning 1)
  insert into rls_check (check_name, result) select 'B cannot update A', case when (select count(*) from u) = 0 then 'ok' else 'FAIL' end;
with d as (delete from public.saves where user_id = '00000000-0000-4000-8000-00000000000a' returning 1)
  insert into rls_check (check_name, result) select 'B cannot delete A', case when (select count(*) from d) = 0 then 'ok' else 'FAIL' end;
insert into rls_check (check_name, result) select 'B cannot write on A''s revision', case when public.put_save('{"v":1}'::jsonb, 2) = -1 then 'ok' else 'FAIL' end;
insert into rls_check (check_name, result) select 'B gets a copy of its own', case when public.put_save('{"v":1}'::jsonb, 0) = 1 then 'ok' else 'FAIL' end;

-- nobody signed in: nothing at all
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
insert into rls_check (check_name, result) select 'anon sees no save', case when (select count(*) from public.saves) = 0 then 'ok' else 'FAIL' end;

-- back to A: its row is as A left it, and A may delete it
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into rls_check (check_name, result) select 'A''s copy untouched by B', case when (select doc->>'t' from public.saves) = '2' then 'ok' else 'FAIL' end;
with d as (delete from public.saves returning 1)
  insert into rls_check (check_name, result) select 'A can delete its own copy', case when (select count(*) from d) = 1 then 'ok' else 'FAIL' end;

reset role;
select check_name, result from rls_check order by n;
rollback;
