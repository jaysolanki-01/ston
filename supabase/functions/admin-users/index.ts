// Admin-only user management. Runs on Supabase (Deno) with the service-role key, which never reaches the browser.
// Deploy:  supabase functions deploy admin-users
// Actions (POST JSON): create | reset-password | update-email | delete
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const tempPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const buf = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(buf, (n) => chars[n % chars.length]).join('') + '#7';
};
const passwordProblem = (p: string) =>
  p.length < 8 ? 'Use at least 8 characters.' : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'Use letters and numbers.' : null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Identify the caller from their JWT, then require an active administrator.
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: who, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !who.user) return json({ error: 'Not signed in.' }, 401);
  const { data: caller } = await admin.from('profiles').select('role,status,name').eq('id', who.user.id).single();
  if (!caller || caller.role !== 'ADMIN' || caller.status !== 'ACTIVE') {
    return json({ error: 'Only an Administrator can do this.' }, 403);
  }

  let body: Record<string, any>;
  try { body = await req.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

  try {
    switch (body.action) {
      case 'create': {
        const email = String(body.email ?? '').trim().toLowerCase();
        if (!email) return json({ error: 'Email is required.' }, 400);
        let password = body.password ? String(body.password) : '';
        let generated: string | undefined;
        if (password) {
          const problem = passwordProblem(password);
          if (problem) return json({ error: problem }, 400);
        } else {
          password = generated = tempPassword();
        }
        const { data, error } = await admin.auth.admin.createUser({
          email, password, email_confirm: true,
          user_metadata: { name: body.name ?? '', phone: body.phone ?? '', title: body.title ?? '' },
        });
        if (error || !data.user) return json({ error: error?.message ?? 'Could not create user.' }, 400);
        const role = body.role === 'ADMIN' ? 'ADMIN' : 'SALES_EXECUTIVE';
        const { data: profile, error: pErr } = await admin.from('profiles').update({
          name: body.name ?? '', phone: body.phone ?? '', title: body.title ?? '',
          username: (body.username || email.split('@')[0]).toLowerCase(), avatar: body.avatar ?? '',
          role, status: 'ACTIVE', must_change_password: true,
          approved_by: caller.name || 'Admin', approved_at: new Date().toISOString(),
        }).eq('id', data.user.id).select('*').single();
        if (pErr) return json({ error: pErr.message }, 400);
        return json({ profile, tempPassword: generated });
      }
      case 'reset-password': {
        let password = body.password ? String(body.password) : '';
        let generated: string | undefined;
        if (password) {
          const problem = passwordProblem(password);
          if (problem) return json({ error: problem }, 400);
        } else {
          password = generated = tempPassword();
        }
        const { error } = await admin.auth.admin.updateUserById(String(body.userId), { password });
        if (error) return json({ error: error.message }, 400);
        await admin.from('profiles').update({ must_change_password: true }).eq('id', String(body.userId));
        return json({ tempPassword: generated });
      }
      case 'update-email': {
        const email = String(body.email ?? '').trim().toLowerCase();
        const { error } = await admin.auth.admin.updateUserById(String(body.userId), { email, email_confirm: true });
        if (error) return json({ error: error.message }, 400);
        await admin.from('profiles').update({ email }).eq('id', String(body.userId));
        return json({ ok: true });
      }
      case 'delete': {
        const id = String(body.userId);
        if (id === who.user.id) return json({ error: 'You cannot delete your own account.' }, 400);
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }
      default:
        return json({ error: 'Unknown action.' }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Unexpected error.' }, 500);
  }
});
