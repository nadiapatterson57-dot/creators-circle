'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { requestPasswordReset, resetMemberPassword, type RecoveryState } from './recovery-actions';

const initial: RecoveryState = { status: 'idle', email: '', message: '' };
const field = 'mt-2 w-full min-w-0 rounded-xl border border-[#D1DDD3] bg-white px-4 py-3 text-base text-[#10271C] outline-none focus:border-[#187C49] focus:ring-2 focus:ring-[#187C49]/20';
const button = 'block w-full rounded-full bg-[#F5B900] px-5 py-3.5 text-center font-bold text-[#081D14] hover:bg-[#FFD34D] disabled:cursor-wait disabled:opacity-60';
export default function RecoveryForm({ mode }: { mode: 'request' | 'reset' }) {
  const reset = mode === 'reset';
  const [state, action, pending] = useActionState(reset ? resetMemberPassword : requestPasswordReset, initial, reset ? '/member/reset-password' : '/member/forgot-password');
  const [email, setEmail] = useState(state.email);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.status !== 'idle') feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state]);
  if (state.status === 'success') return <div ref={feedback} role="status" className="mt-6"><div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-[#14663B]">{state.message}</div><Link href="/member" className={button + ' mt-6'}>Sign in with new password</Link></div>;
  if (state.status === 'sent') return <div ref={feedback} role="status" className="mt-6"><div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-[#14663B]">{state.message}</div><p className="mt-4 text-sm leading-6 text-[#526657]">No code? Wait a few minutes, confirm the address is correct, or contact the community team.</p><Link href="/member/reset-password" className={button + ' mt-6'}>Enter reset code</Link><a href="/member/forgot-password" className="mt-4 block text-center text-sm font-semibold text-[#187C49] hover:underline">Use a different email or request another code</a></div>;
  return <form action={action} aria-busy={pending} className="mt-6 space-y-4">
    <label className="block text-sm font-semibold">Email address<input type="email" autoComplete="email" name="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required className={field} placeholder="you@example.com" /></label>
    {reset && <>
      <label className="block text-sm font-semibold">Reset code<input type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" minLength={6} maxLength={10} required className={field} /></label>
      <label className="block text-sm font-semibold">New password<input type="password" autoComplete="new-password" name="password" minLength={12} maxLength={72} required className={field} /></label>
      <p className="text-xs leading-5 text-[#526657]">Use a unique password of at least 12 characters.</p>
      <label className="block text-sm font-semibold">Confirm new password<input type="password" autoComplete="new-password" name="confirmation" minLength={12} maxLength={72} required className={field} /></label>
    </>}
    {state.message && <div ref={feedback} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">{state.message}</div>}
    <button type="submit" className={button} disabled={pending}>{pending ? (reset ? 'Updating password…' : 'Requesting reset code…') : (reset ? 'Reset password' : 'Send reset code')}</button>
    {pending && <p role="status" className="text-center text-xs text-[#526657]">Please wait. Do not refresh this page.</p>}
    <Link href={reset ? '/member/forgot-password' : '/member/reset-password'} className="block text-center text-sm font-semibold text-[#187C49] hover:underline">{reset ? 'Request a new reset code' : 'Already have a reset code?'}</Link>
  </form>;
}
