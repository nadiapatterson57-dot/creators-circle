'use server';

import { redirect } from 'next/navigation';
import { memberConfig, memberAuthClient, approvedMember } from '../member-auth';

// Verify the invitation code and set a password using that authenticated session.
// No privileged Auth password changes and no password/token logging.
export async function completeActivation(_previous: { message: string; email: string }, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const failure = (message: string) => ({ message, email: email.slice(0, 254) });
  const config = memberConfig();
  if (!config) return failure('Activation is not configured. Contact the community team.');
  const token = String(formData.get('code') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirmation = String(formData.get('confirmation') ?? '');
  if (email.length > 254 || !email.includes('@') || !/^\d{6,10}$/.test(token) || password.length < 12 || password.length > 72 || password !== confirmation) return failure('Check your email, invitation code and matching passwords (12–72 characters).');
  let result = 'code';
  try {
    const client = memberAuthClient(config);
    const { data, error } = await client.auth.verifyOtp({ email, token, type: 'invite' });
    if (!error && data.session && data.user) {
      if (await approvedMember(config, data.user)) {
        const { error: passwordError } = await client.auth.updateUser({ password });
        result = passwordError ? 'password' : 'success';
      } else {
        result = 'membership';
      }
      // No activation session is persisted to the browser.
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  } catch { result = 'unavailable'; }
  if (result === 'success') redirect('/member/activate?done=1');
  const messages: Record<string, string> = {
    code: 'The invitation code is invalid or expired. Ask the community team for a new invitation.',
    membership: 'Your approved membership could not be verified. Contact the community team.',
    password: 'Your email was verified, but the password could not be saved. Contact the community team for password recovery.',
    unavailable: 'Activation is temporarily unavailable. If your code no longer works, contact the community team.',
  };
  return failure(messages[result] ?? 'Unable to activate your account.');

}
