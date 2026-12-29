import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

export const MEMBER_COOKIE = 'cc_member_access';
export const MEMBER_COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/member' };
export const MEMBER_SESSION_LIMIT_SECONDS = 3600;

const authOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

export type Member = {
  id: string;
  auth_user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  location: string;
  creative_discipline: string;
  experience_level: string;
  instagram_username: string | null;
  portfolio_url: string | null;
  status: string;
  created_at: string;
};

export function memberConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !publicKey || !secret) return null;
  if (!publicKey.startsWith('sb_publishable_') && !publicKey.startsWith('eyJ')) return null;
  if (!secret.startsWith('sb_secret_') && !secret.startsWith('eyJ')) return null;
  return { url, publicKey, secret };
}

type Config = NonNullable<ReturnType<typeof memberConfig>>;

export function memberAuthClient(config: Config) {
  return createClient(config.url, config.publicKey, { auth: authOptions });
}

// Authorization uses the authenticated, verified Supabase user ID AND approved status.
// Email confirmation and a matching email are additional checks, not account identifiers.
export async function approvedMember(config: Config, user: { id: string; email?: string; email_confirmed_at?: string | null }): Promise<Member | null> {
  if (!user.id || !user.email || !user.email_confirmed_at) return null;
  const service = createClient(config.url, config.secret, { auth: authOptions });
  const { data, error } = await service.from('membership_applications')
    .select('id,full_name,email,phone,location,creative_discipline,experience_level,instagram_username,portfolio_url,status,created_at')
    .eq('auth_user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();
  if (error || !data || data.status !== 'approved') return null;
  if (data.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) return null;
  return { ...data, auth_user_id: user.id } as Member;
}

export async function getMember(): Promise<Member | null> {
  const config = memberConfig();
  if (!config) return null;
  const token = (await cookies()).get(MEMBER_COOKIE)?.value;
  if (!token || token.length > 12000) return null;
  try {
    const { data, error } = await memberAuthClient(config).auth.getUser(token);
    if (error || !data.user) return null;
    return await approvedMember(config, data.user);
  } catch { return null; }
}
