# STON on Supabase — setup (about 10 minutes)

Without the two `VITE_SUPABASE_*` variables the app keeps running on browser storage, exactly as before.
With them, STON uses Supabase for **sign-in, a shared database and live updates**.

## 1. Create the project
1. Go to <https://supabase.com> → **New project** (free tier is fine). Note the database password somewhere safe.
2. **Project Settings → API**: copy the **Project URL** and the **anon / public** key.
   Never use the `service_role` key in the app or in `.env`.

## 2. Create the tables and access rules
**SQL Editor → New query** → paste all of `supabase/migrations/0001_init.sql` → **Run**.
It is safe to run again.

## 3. Deploy the admin function (creates users / resets passwords)
```bash
npm i -g supabase          # or: npx supabase ...
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy admin-users
```
The function uses the project's service-role key on the server only (Supabase injects it automatically).

## 4. Auth settings (Authentication → Providers → Email)
- Keep **Email** enabled.
- Turn **Confirm email OFF** if people should be able to request access without a mail step
  (the Administrator approves them anyway), or leave it ON if you prefer confirmed addresses.
- Authentication → URL Configuration: set **Site URL** to your deployed address.

## 5. Point the app at Supabase
Create `.env` (local) and add the same two variables in Vercel → Settings → Environment Variables:
```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public key>
```
Redeploy. The first screen is the normal STON login.

## 6. Make yourself the Administrator
1. Open the app → **Request access** → create your account.
2. In the SQL Editor run (with your email):
   ```sql
   update public.profiles
      set role = 'ADMIN', status = 'ACTIVE', approved_by = 'Owner', approved_at = now()
    where email = 'you@example.com';
   ```
3. Sign in. Add your team under **Team & Credentials**: a one-time temporary password is shown and each person must change it at first sign-in.

## How access is enforced
Rules live in the database (Row Level Security), not in the browser:
- Sales reps read and write only their own leads, plus follow-ups, meetings, activities and pricing on those leads.
- Admins see everything.
- Audit log: anyone can add entries, only admins can read them, nobody can edit or delete.
- Role, status and email can only be changed by an admin; a pending account can read and write nothing.

## Notes
- "View as user" is hidden in Supabase mode (the database always applies the real signed-in user's rules).
- CRM objects are stored as JSON in a `data` column next to the key columns used by the access rules.
- Seed/demo data is not loaded in Supabase mode; the CRM starts empty.
