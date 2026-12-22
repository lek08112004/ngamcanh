# Supabase: what the site needs, and what only the owner can do

The site works without Supabase (everything is saved in the browser first). Supabase keeps a copy
of the save and, with migration 002, lets a visitor sign in with an email code to use the same
progress on several devices. None of the steps below has been done yet by the maintainers: they change the
real project and need the owner's own login.

## 1. Migrations (SQL Editor → New query → paste → Run), in order

| # | File | What it does | Safe to run twice |
|---|------|--------------|-------------------|
| 001 | `schema.sql` | `saves` (one row per user, RLS: own row only), `telemetry` (insert-only) | yes |
| 002 | `migrations/002_revisions_and_accounts.sql` | `saves.rev` (server revision), a 200 kB size limit, "delete own save", `put_save(doc, rev)` | yes |

Until 002 is run, the site keeps working with the older rule (newer progress time wins, uploads
pause when the cloud copy is newer) and the status line says "máy chủ chưa có bước nâng cấp 002".

**Back out of 002** (only if needed; nothing is lost, the rows stay):
`drop function if exists public.put_save(jsonb, bigint);` and
`drop policy if exists "delete own save" on public.saves;`. The `rev` column can stay.

## 2. Check the policies with two users

Run `tests/rls_two_users.sql` in the SQL Editor. It creates two made-up users inside a transaction,
tries every way one could read, change or delete the other's save, prints a table of `ok`/`FAIL`,
and rolls everything back. Every row must say `ok`. (Not yet run against the real project.)

## 3. Email sign-in (code, not link)

The site asks for a 6-digit code (`signInWithOtp` then `verifyOtp({ type: 'email' })`), so the
visitor never leaves the page and no redirect URL is involved.

1. Authentication → Sign In / Providers → **Email**: enabled. "Confirm email" may stay on.
2. Authentication → Emails → **Magic Link** template: put the code in it, for example
   `<p>Mã đăng nhập Aurora Vale của bạn: <b>{{ .Token }}</b></p><p>Mã dùng được trong một giờ. Nếu bạn không yêu cầu, hãy bỏ qua thư này.</p>`
   (Supabase docs: the Magic Link template becomes a code when it contains `{{ .Token }}`.)
   Do the same in **Confirm signup** for first-time addresses if that template is the one sent.
3. Email OTP expiration (Email provider settings): the default is one hour; 10–15 minutes is
   kinder to security and still comfortable.
4. **Sending email**: the project's built-in sender is meant for trying things out and is
   strictly limited (Supabase has said it only delivers to the project team's own addresses and
   to a few messages an hour; check the current wording in the dashboard). For real visitors,
   set up custom SMTP under Authentication → Emails → SMTP settings.
5. Anonymous sign-ins (guests) stay enabled, as before.
6. URL Configuration (Authentication → URL Configuration): set **Site URL** to
   `https://ngamcanh.pages.dev`. The code flow does not redirect, but the email templates use the
   Site URL for links, so it should not stay at `http://localhost:3000`. For local work add
   `http://localhost:8765/**` and `http://127.0.0.1:8765/**` to Redirect URLs.

## 4. What is not there

- **Deleting an account** needs a server function holding the service role key (an Edge
  Function). The site has none, so it offers no such button. A visitor can delete their cloud
  copy and the progress on their device; the empty account remains until the owner deletes it
  in Authentication → Users.
- The owner's private books (`private/`) are not in Supabase and must not be: a protected reader
  would need private Storage plus a policy that only the owner's user id may read, which does not
  exist yet. Until then they are not published at all.
- No secret key anywhere in the repo or the site. `js/core/cloud.js` holds the publishable key, which
  is meant for browsers; RLS is what protects the data.
