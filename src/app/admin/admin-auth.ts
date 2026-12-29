import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

export const ADMIN_COOKIE = 'cc_admin_access';
export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/admin',
};

export const SESSION_LIMIT_SECONDS = 3600;

export function adminConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  const adminId = process.env.ADMIN_USER_ID?.trim().toLowerCase();
  if (!url || !publicKey || !secret || !adminId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(adminId)) return null;
  if (!publicKey.startsWith('sb_publishable_') && !publicKey.startsWith('eyJ')) return null;
  if (!secret.startsWith('sb_secret_') && !secret.startsWith('eyJ')) return null;
  return { url, publicKey, secret, adminId };
}

const authOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

export function authClient(config: NonNullable<ReturnType<typeof adminConfig>>) {
  return createClient(config.url, config.publicKey, { auth: authOptions });
}

// Always verify the signed token with Supabase Auth, then enforce the exact admin user ID.
// Never trust a client-provided role, email, cookie value or page visibility alone.
export async function getAdmin() {
  const config = adminConfig();
  if (!config) return null;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || token.length > 12000) return null;
  try {
    const { data, error } = await authClient(config).auth.getUser(token);
    if (error || !data.user || data.user.id.toLowerCase() !== config.adminId) return null;
    return { id: data.user.id, email: data.user.email ?? 'Administrator' };
  } catch { return null; }
}

// Call only AFTER getAdmin() has authorized the request.
export function adminDataClient() {
  const config = adminConfig();
  if (!config) throw new Error('Admin is not configured');
  return createClient(config.url, config.secret, { auth: authOptions });
}
