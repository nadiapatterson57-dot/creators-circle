'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ADMIN_COOKIE, ADMIN_COOKIE_OPTIONS, SESSION_LIMIT_SECONDS, adminConfig, authClient, getAdmin, adminDataClient } from './admin-auth';

const validStatuses = ['pending', 'approved', 'declined'];

export async function signIn(_previous: { message: string; email: string }, formData: FormData) {
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  const failure = (message: string) => ({ message, email: username.slice(0, 32) });
  const config = adminConfig();
  if (!config) return failure('Sign-in is not configured yet. Contact the community team.');
  const password = String(formData.get('password') ?? '');
  if (username !== 'admin' || password.length < 1 || password.length > 1024) return failure('Sign-in failed. Check your credentials and administrator authorization.');
  let token: string | null = null;
  let ttl = 0;
  try {
    // Resolve the one configured administrator on the server. Do not expose their email.
    const account = await adminDataClient().auth.admin.getUserById(config.adminId);
    const email = account.data?.user?.email;
    if (account.error || !email || account.data.user?.id.toLowerCase() !== config.adminId)
      return failure('Sign-in failed. Check your credentials and administrator authorization.');
    const { data, error } = await authClient(config).auth.signInWithPassword({ email, password });
    if (!error && data.session && data.user && data.user.id.toLowerCase() === config.adminId) {
      token = data.session.access_token;
      ttl = Math.min(SESSION_LIMIT_SECONDS, Math.floor(data.session.expires_in));
    }
  } catch { /* generic failure; never log passwords or tokens */ }
  if (!token || ttl <= 0) return failure('Sign-in failed. Check your credentials and administrator authorization.');
  (await cookies()).set(ADMIN_COOKIE, token, { ...ADMIN_COOKIE_OPTIONS, maxAge: ttl });
  redirect('/admin');
}

export async function signOut() {
  // This starter intentionally does not persist a refresh token.
  // Clear the local session; the access token also expires at its normal expiry.
  (await cookies()).set(ADMIN_COOKIE, '', { ...ADMIN_COOKIE_OPTIONS, maxAge: 0 });
  redirect('/admin');
}

export async function updateApplicationStatus(formData: FormData) {
  // Server Actions are reachable independently of the UI: reauthorize every mutation.
  const admin = await getAdmin();
  if (!admin) redirect('/admin?error=expired');
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '');
  const currentFilter = String(formData.get('filter') ?? 'all');
  const filter = ['all', ...validStatuses].includes(currentFilter) ? currentFilter : 'all';
  const currentPage = Number(formData.get('page') ?? 1);
  const page = Number.isSafeInteger(currentPage) && currentPage >= 1 && currentPage <= 10000 ? currentPage : 1;
  const destination = `/admin?status=${encodeURIComponent(filter)}&page=${page}`;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !validStatuses.includes(status)) redirect(`${destination}&result=invalid`);
  let updated = false;
  try {
    const client = adminDataClient();
    const { data, error } = await client.from('membership_applications').update({ status }).eq('id', id).select('id').maybeSingle();
    updated = !error && Boolean(data);
    if (error) console.error('Admin status update failed:', error.code);
  } catch { console.error('Admin status update unavailable'); }
  revalidatePath('/admin');
  redirect(`${destination}&result=${updated ? 'updated' : 'failed'}`);
}

// Explicit administrator action: approving alone never sends email.
export async function activateMember(formData: FormData) {
  if (!(await getAdmin())) redirect('/admin?error=expired');
  const id = String(formData.get('id') ?? '');
  const f = String(formData.get('filter') ?? 'all');
  const filter = ['all', ...validStatuses].includes(f) ? f : 'all';
  const n = Number(formData.get('page') ?? 1);
  const page = Number.isSafeInteger(n) && n >= 1 && n <= 10000 ? n : 1;
  const destination = `/admin?status=${encodeURIComponent(filter)}&page=${page}`;
  let result = 'activation_failed';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    try {
      const client = adminDataClient();
      const { data: app, error } = await client.from('membership_applications')
        .select('id,email,status,auth_user_id').eq('id', id).maybeSingle();
      if (error || !app || app.status !== 'approved') {
        result = 'activation_not_approved';
      } else {
        const { data: matches, error: lookupError } = await client.rpc('cc_find_auth_account', { p_application_id: id });
        if (lookupError || !Array.isArray(matches) || matches.length > 1) {
          result = 'activation_lookup';
        } else {
          const account = matches[0] as { user_id: string; confirmed: boolean } | undefined;
          if (app.auth_user_id && app.auth_user_id !== account?.user_id) {
            result = 'activation_conflict';
          } else {
            // Match by the approved application's email, never by an ID supplied by the browser.
            const link = async (uid: string) => {
              let update = client.from('membership_applications').update({ auth_user_id: uid })
                .eq('id', id).eq('email', app.email).eq('status', 'approved');
              update = app.auth_user_id ? update.eq('auth_user_id', uid) : update.is('auth_user_id', null);
              const { data, error } = await update.select('id').maybeSingle();
              return !error && Boolean(data);
            };
            if (account?.confirmed) {
              result = await link(account.user_id) ? 'activation_linked' : 'activation_conflict';
            } else {
              const target = process.env.MEMBER_ACTIVATION_URL?.trim();
              let safeTarget: URL | null = null;
              try {
                if (target) {
                  const url = new URL(target);
                  const localDev = process.env.NODE_ENV !== 'production' && url.hostname === 'localhost' && url.protocol === 'http:';
                  if ((url.protocol === 'https:' || localDev) && url.pathname === '/member/activate' && !url.username && !url.password && !url.search && !url.hash) safeTarget = url;
                }
              } catch { /* invalid configuration */ }
              if (process.env.MEMBER_INVITES_ENABLED !== 'true' || !safeTarget) {
                result = 'activation_email_disabled';
              } else {
                const email = String(app.email).trim().toLowerCase();
                const { data: invited, error: inviteError } = await client.auth.admin.inviteUserByEmail(email, { redirectTo: safeTarget.href });
                if (inviteError || !invited.user || invited.user.email?.trim().toLowerCase() !== email) {
                  result = 'activation_email_failed';
                } else if (account && invited.user.id !== account.user_id) {
                  result = 'activation_conflict';
                } else {
                  result = await link(invited.user.id) ? 'activation_invited' : 'activation_link_failed';
                }
              }
            }
          }
        }
      }
    } catch { console.error('Member activation failed'); }
  }
  revalidatePath('/admin');
  redirect(`${destination}&result=${result}`);
}
