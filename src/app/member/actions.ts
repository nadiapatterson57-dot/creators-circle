'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { MEMBER_COOKIE, MEMBER_COOKIE_OPTIONS, MEMBER_SESSION_LIMIT_SECONDS, memberConfig, memberAuthClient, approvedMember } from './member-auth';

export async function memberSignIn(_previous: { message: string; email: string }, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const failure = (message: string) => ({ message, email: email.slice(0, 254) });
  const config = memberConfig();
  if (!config) return failure('Sign-in is not configured yet. Contact the community team.');
  const password = String(formData.get('password') ?? '');
  if (!email.includes('@') || email.length > 254 || password.length < 1 || password.length > 1024) return failure('Unable to sign in. Check your credentials and make sure your approved account has been activated.');
  let token: string | null = null;
  let ttl = 0;
  try {
    const { data, error } = await memberAuthClient(config).auth.signInWithPassword({ email, password });
    if (!error && data.session && data.user && await approvedMember(config, data.user)) {
      token = data.session.access_token;
      ttl = Math.min(MEMBER_SESSION_LIMIT_SECONDS, Math.floor(data.session.expires_in));
    }
  } catch { /* Generic error; credentials and member records are never logged. */ }
  if (!token || ttl <= 0) return failure('Unable to sign in. Check your credentials and make sure your approved account has been activated.');
  (await cookies()).set(MEMBER_COOKIE, token, { ...MEMBER_COOKIE_OPTIONS, maxAge: ttl });
  redirect('/member');
}

export async function memberSignOut() {
  (await cookies()).set(MEMBER_COOKIE, '', { ...MEMBER_COOKIE_OPTIONS, maxAge: 0 });
  redirect('/member');
}
