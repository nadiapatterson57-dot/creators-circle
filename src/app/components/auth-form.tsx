'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

type State = { message: string; email: string };
type Props = { action: (previous: State, formData: FormData) => Promise<State>; mode: 'member' | 'admin' | 'activation'; configured?: boolean };
const input = 'mt-2 w-full min-w-0 rounded-xl border border-[#D1DDD3] bg-white px-4 py-3 text-base text-[#10271C] outline-none focus:border-[#137849] focus:ring-2 focus:ring-[#137849]/20';
const button = 'w-full rounded-full bg-[#F5B900] px-5 py-3.5 font-bold text-[#081D14] hover:bg-[#FFD34D] disabled:cursor-not-allowed disabled:opacity-60';

export default function AuthForm({ action, mode, configured = true }: Props) {
  const activation = mode === 'activation';
  const path = mode === 'admin' ? '/admin' : activation ? '/member/activate' : '/member';
  const [state, submit, pending] = useActionState(action, { message: '', email: '' }, path);
  const [email, setEmail] = useState(state.email);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.message) feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state]);
  return <form action={submit} className="mt-6 space-y-4" aria-busy={pending}>
    <label className="block text-sm font-semibold">{mode === 'admin' ? 'Username' : 'Email address'}<input name={mode === 'admin' ? 'username' : 'email'} type={mode === 'admin' ? 'text' : 'email'} autoCapitalize="none" spellCheck={false} autoComplete={activation ? 'email' : 'username'} value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} className={input} placeholder={mode === 'admin' ? 'Username' : 'you@example.com'} /></label>
    {activation && <label className="block text-sm font-semibold">Invitation code<input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" minLength={6} maxLength={10} required className={input} /></label>}
    <label className="block text-sm font-semibold">{activation ? 'New password' : 'Password'}<input name="password" type="password" autoComplete={activation ? 'new-password' : 'current-password'} required minLength={activation ? 12 : 1} maxLength={activation ? 72 : 1024} className={input} /></label>
    {activation && <label className="block text-sm font-semibold">Confirm password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={72} required className={input} /></label>}
    {state.message && <div ref={feedback} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">{state.message}<p className="mt-2">For security, re-enter {activation ? 'your code and passwords' : 'your password'} before retrying.</p></div>}
    <button type="submit" disabled={!configured || pending} className={button}>{pending ? (activation ? 'Activating account…' : 'Signing in…') : (activation ? 'Activate account' : 'Sign in')}</button>
    {pending && <p role="status" className="text-center text-sm text-[#526657]">Please wait. Do not refresh this page.</p>}
  </form>;
}

export function PendingSubmit({ label, pendingLabel, className }: { label: string; pendingLabel: string; className: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} aria-busy={pending} className={className + ' disabled:cursor-wait disabled:opacity-60'}>{pending ? pendingLabel : label}</button>;
}
