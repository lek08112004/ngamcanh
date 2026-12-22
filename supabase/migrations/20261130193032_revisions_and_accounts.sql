-- Aurora Vale, migration 2: save revisions (optimistic concurrency), a size limit, deleting
-- your own cloud copy, and email accounts.
--
-- Run AFTER 20261114200352_saves_and_telemetry.sql (migration 1). Safe to run twice. Nothing here deletes data.
-- How: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Then run supabase/tests/rls_two_users.sql in the same editor to check that one user cannot
-- read or write another's save (it changes nothing: it runs inside a transaction that is rolled back).
--
-- What it adds:
--  * saves.rev: a revision number the server keeps. A client sends the revision it last saw;
--    the server writes only if nobody wrote in between (put_save below), otherwise the client is
--    told "conflict" and asks the visitor which copy to keep. Clocks on the devices are never
--    trusted for this.
--  * a size limit on a save (200 kB of JSON; a real save is a few kB).
--  * a delete policy: a signed-in visitor can delete their own cloud copy (not anyone else's).
--  * put_save(p_doc, p_rev): runs as the caller (security invoker), so the RLS policies of
--    migration 1 still decide what the caller may touch. Returns the new revision, or -1 on a conflict.
--
-- Accounts: the site signs visitors in either anonymously (a guest) or with an email code
-- (supabase.auth.signInWithOtp / verifyOtp). Both are rows in auth.users and both get the same
-- policies: auth.uid() = user_id. Nothing in this file depends on which kind a user is.

alter table public.saves add column if not exists rev bigint not null default 1;

alter table public.saves drop constraint if exists saves_doc_size;
alter table public.saves add constraint saves_doc_size check (pg_column_size(doc) < 200000);

drop policy if exists "delete own save" on public.saves;
create policy "delete own save" on public.saves
  for delete
  using (auth.uid() = user_id);

create or replace function public.put_save(p_doc jsonb, p_rev bigint)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  new_rev bigint;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_doc is null or jsonb_typeof(p_doc) <> 'object' then
    raise exception 'a save is a JSON object' using errcode = '22023';
  end if;
  if p_rev = 0 then
    -- the first copy of this user: only if there is none yet
    insert into public.saves (user_id, doc, rev) values (uid, p_doc, 1)
      on conflict (user_id) do nothing
      returning rev into new_rev;
  else
    update public.saves set doc = p_doc, rev = rev + 1
      where user_id = uid and rev = p_rev
      returning rev into new_rev;
  end if;
  return coalesce(new_rev, -1);
end;
$$;

revoke all on function public.put_save(jsonb, bigint) from public;
grant execute on function public.put_save(jsonb, bigint) to authenticated;
