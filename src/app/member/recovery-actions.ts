'use server';

import { createHash } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { memberConfig, memberAuthClient, approvedMember, MEMBER_COOKIE, MEMBER_COOKIE_OPTIONS } from './member-auth';

export type RecoveryState = { status: 'idle' | 'error' | 'sent' | 'success'; message: string; email: string };
const generic = 'If this email belongs to an eligible Creators Circle member, a reset code will be sent. Check your inbox and spam folder.';

const limits = new Map<string, { count: number; expires: number }>();
// Best-effort per-process limiter; Supabase Auth limits also apply. Use distributed abuse protection before production.
async function allowAttempt(kind: 'request' | 'verify', email: string) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local').slice(0, 128);
  const now = Date.now();
  for (const [key, bucket] of limits) if (bucket.expires <= now) limits.delete(key);
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  const keys = [kind + ':ip:' + hash(ip), kind + ':email:' + hash(email)];
  const caps = kind === 'request' ? [12, 3] : [25, 8];
  if (limits.size >= 4000 || keys.some((key, i) => (limits.get(key)?.count ?? 0) >= caps[i])) return false;
  for (const key of keys) {
    const bucket = limits.get(key);
    if (bucket) bucket.count++;
    else limits.set(key, { count: 1, expires: now + 10 * 60 * 1000 });
  }
  return true;
}

function normalizedEmail(formData: FormData) {
  const value = formData.get('email');
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
function validEmail(email: string) { return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function errorState(email: string, message: string): RecoveryState { return { status: 'error', email: email.slice(0, 254), message }; }

// Derive from trusted server configuration, never from a browser-provided redirect URL.
function recoveryUrl(): string | null {
  try {
    const raw = process.env.MEMBER_ACTIVATION_URL?.trim();
    if (!raw) return null;
    const url = new URL(raw);
    const local = process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && url.hostname === 'localhost';
    if ((!local && url.protocol !== 'https:') || url.pathname !== '/member/activate' || url.username || url.password || url.search || url.hash) return null;
    url.pathname = '/member/reset-password';
    return url.href;
  } catch { return null; }
}

export async function requestPasswordReset(_previous: RecoveryState, formData: FormData): Promise<RecoveryState> {
  const email = normalizedEmail(formData);
  if (!validEmail(email)) return errorState(email, 'Enter a valid email address.');
  const config = memberConfig();
  const redirectTo = recoveryUrl();
  if (!config || !redirectTo) return errorState(email, 'Password recovery is not configured. Please contact the community team.');
  const response: RecoveryState = { status: 'sent', email, message: generic };
  try {
    if (!await allowAttempt('request', email)) return response;
    const service = createClient(config.url, config.secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data: application, error: lookupError } = await service.from('membership_applications')
      .select('auth_user_id,email').eq('email', email).eq('status', 'approved').not('auth_user_id', 'is', null).maybeSingle();
    if (lookupError) { console.warn('Member recovery lookup failed:', lookupError.code); return response; }
    if (!application?.auth_user_id) return response;
    // Do not send recovery to unconfirmed accounts, unmatched or declined applications.
    const { data: account, error: accountError } = await service.auth.admin.getUserById(application.auth_user_id);
    if (accountError || !account.user?.email_confirmed_at || account.user.email?.trim().toLowerCase() !== email) return response;
    const { error } = await memberAuthClient(config).auth.resetPasswordForEmail(email, { redirectTo });
    if (error) console.warn('Member recovery email request failed:', error.code ?? 'delivery_error');
  } catch {
    console.warn('Member recovery request unavailable');
  }
  // Unknown emails, denied applications, throttling and provider failures use the same message.
  return response;
}

export async function resetMemberPassword(_previous: RecoveryState, formData: FormData): Promise<RecoveryState> {
  const email = normalizedEmail(formData);
  const code = String(formData.get('code') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirmation = String(formData.get('confirmation') ?? '');
  if (!validEmail(email) || !/^\d{6,10}$/.test(code) || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72 || password !== confirmation) {
    return errorState(email, 'Check your email, reset code and matching passwords. Use at least 12 characters and no more than 72 UTF-8 bytes.');
  }
  const config = memberConfig();
  if (!config) return errorState(email, 'Password recovery is not configured. Please contact the community team.');
  if (!await allowAttempt('verify', email)) return errorState(email, 'Too many attempts. Wait a few minutes before trying again.');
  const client = memberAuthClient(config);
  let verified = false;
  let changed = false;
  try {
    const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'recovery' });
    if (error || !data.session || !data.user) return errorState(email, 'The reset code is invalid or expired. Request a new code and try again.');
    verified = true;
    if (data.user.email?.trim().toLowerCase() !== email || !await approvedMember(config, data.user)) {
      return errorState(email, 'We could not verify an approved member account. Contact the community team.');
    }
    const { error: updateError } = await client.auth.updateUser({ password });
    if (updateError) return errorState(email, 'The code was verified, but the password could not be saved. Request a new reset code and try a different password.');
    changed = true;
    // Best-effort revocation of refresh sessions after a successful password change.
    try { await client.auth.signOut({ scope: 'global' }); } catch { /* password was already changed */ }
    try { (await cookies()).set(MEMBER_COOKIE, '', { ...MEMBER_COOKIE_OPTIONS, maxAge: 0 }); } catch { /* password was already changed */ }
    return { status: 'success', email: '', message: 'Your password has been changed. Sign in using your new password.' };
  } catch {
    return changed ? { status: 'success', email: '', message: 'Your password has been changed. Sign in using your new password.' } : errorState(email, verified ? 'Password reset was interrupted after verification. Request a new code before trying again.' : 'Password recovery is temporarily unavailable. Please try again.');
  } finally {
    if (verified && !changed) await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }
}
